package com.rensaar.solarlayout.web

import com.rensaar.solarlayout.application.DuplicateKey
import com.rensaar.solarlayout.application.IdempotencyClaim
import com.rensaar.solarlayout.application.IdempotencyStore
import com.rensaar.solarlayout.application.StoredResponse
import com.rensaar.solarlayout.application.Transactions
import com.rensaar.solarlayout.sharedkernel.UserId
import com.rensaar.solarlayout.sharedkernel.UtcClock
import jakarta.servlet.FilterChain
import jakarta.servlet.ReadListener
import jakarta.servlet.ServletInputStream
import jakarta.servlet.http.HttpServletRequest
import jakarta.servlet.http.HttpServletRequestWrapper
import jakarta.servlet.http.HttpServletResponse
import org.springframework.http.HttpHeaders
import org.springframework.http.HttpStatus
import org.springframework.web.filter.OncePerRequestFilter
import org.springframework.web.util.ContentCachingResponseWrapper
import java.io.BufferedReader
import java.io.ByteArrayInputStream
import java.io.InputStreamReader
import java.security.MessageDigest
import java.util.HexFormat

/**
 * Replays the first response to a create sent again with the same
 * Idempotency-Key (ADR 031). It runs after the security filters, in the
 * caller's tenant, on a signed-in POST that carries a well-formed key.
 *
 * The key is claimed in 1 transaction and its response kept in another: the
 * request's own work commits in between. A 5xx response is not kept, so the
 * client can retry with the same key. Keys are each user's own: a colleague's
 * key never replays a response to someone else. Bodies over [MAX_BODY_BYTES]
 * are refused before they are read whole, and a response over it is not
 * kept. Bootstrap registers it, after the security filters.
 */
class IdempotencyFilter(
    private val store: IdempotencyStore,
    private val transactions: Transactions,
    private val clock: UtcClock,
    private val problems: ProblemWriter,
) : OncePerRequestFilter() {
    override fun shouldNotFilter(request: HttpServletRequest): Boolean =
        request.method != "POST" || request.getHeader(HEADER)?.matches(KEY) != true

    override fun doFilterInternal(
        request: HttpServletRequest,
        response: HttpServletResponse,
        chain: FilterChain,
    ) {
        val actor = CurrentActor.find(request)
        if (actor == null) {
            chain.doFilter(request, response)
            return
        }
        val key = request.getHeader(HEADER)
        val body =
            boundedBody(request) ?: return problems.write(request, response, HttpStatus.CONTENT_TOO_LARGE)
        val replayable = CachedBodyRequest(request, body)
        val claim =
            try {
                transactions.write { store.claim(key, fingerprint(request, body), actor.userId, clock.now()) }
            } catch (_: DuplicateKey) {
                IdempotencyClaim.InUse
            }
        when (claim) {
            is IdempotencyClaim.Replay -> replay(claim.response, response)
            IdempotencyClaim.InUse -> problems.write(request, response, HttpStatus.CONFLICT, IN_USE)
            IdempotencyClaim.Reused -> problems.write(request, response, HttpStatus.UNPROCESSABLE_CONTENT, REUSED)
            IdempotencyClaim.Claimed -> runAndKeep(Claim(key, actor.userId), replayable, response, chain)
        }
    }

    private fun runAndKeep(
        claim: Claim,
        request: HttpServletRequest,
        response: HttpServletResponse,
        chain: FilterChain,
    ) {
        val recorded = ContentCachingResponseWrapper(response)
        var kept = false
        try {
            chain.doFilter(request, recorded)
            if (recorded.isKeepable()) {
                transactions.write { store.complete(claim.key, claim.by, recorded.toStoredResponse()) }
                kept = true
            }
        } finally {
            // A request that failed on the server leaves the key free for a retry.
            if (!kept) transactions.write { store.release(claim.key, claim.by) }
        }
        recorded.copyBodyToResponse()
    }

    private fun ContentCachingResponseWrapper.isKeepable() =
        !HttpStatus.valueOf(status).is5xxServerError && contentSize <= MAX_BODY_BYTES

    // The body, or null when it is larger than the filter keeps.
    private fun boundedBody(request: HttpServletRequest): ByteArray? {
        if (request.contentLengthLong > MAX_BODY_BYTES) return null
        val body = request.inputStream.readNBytes(MAX_BODY_BYTES + 1)
        return body.takeIf { it.size <= MAX_BODY_BYTES }
    }

    private data class Claim(
        val key: String,
        val by: UserId,
    )

    private fun ContentCachingResponseWrapper.toStoredResponse() =
        StoredResponse(
            status = status,
            contentType = contentType,
            location = getHeader(HttpHeaders.LOCATION),
            etag = getHeader(HttpHeaders.ETAG),
            body = String(contentAsByteArray, Charsets.UTF_8),
        )

    private fun replay(
        kept: StoredResponse,
        response: HttpServletResponse,
    ) {
        response.status = kept.status
        kept.contentType?.let { response.contentType = it }
        kept.location?.let { response.setHeader(HttpHeaders.LOCATION, it) }
        kept.etag?.let { response.setHeader(HttpHeaders.ETAG, it) }
        response.outputStream.write(kept.body.toByteArray(Charsets.UTF_8))
    }

    // The same key may come back only with the same method, address and body.
    private fun fingerprint(
        request: HttpServletRequest,
        body: ByteArray,
    ): String {
        val digest = MessageDigest.getInstance("SHA-256")
        digest.update("${request.method} ${request.requestURI}?${request.queryString.orEmpty()}\n".toByteArray())
        digest.update(body)
        return HexFormat.of().formatHex(digest.digest())
    }

    /** The request with its body read once, so that the controller can read it again. */
    private class CachedBodyRequest(
        request: HttpServletRequest,
        private val body: ByteArray,
    ) : HttpServletRequestWrapper(request) {
        override fun getInputStream(): ServletInputStream {
            val bytes = ByteArrayInputStream(body)
            return object : ServletInputStream() {
                override fun read() = bytes.read()

                override fun isFinished() = bytes.available() == 0

                override fun isReady() = true

                override fun setReadListener(listener: ReadListener) = throw UnsupportedOperationException()
            }
        }

        override fun getReader() = BufferedReader(InputStreamReader(inputStream, characterEncoding ?: "UTF-8"))
    }

    private companion object {
        const val HEADER = "Idempotency-Key"
        const val IN_USE = "idempotency-key-in-use"
        const val REUSED = "idempotency-key-reused"

        // A create's body is a few kilobytes; geometry comes as file uploads, not here.
        const val MAX_BODY_BYTES = 1024 * 1024

        // 1 to 255 visible ASCII characters; the contract's pattern answers any other key.
        val KEY = Regex("[\\x21-\\x7E]{1,255}")
    }
}
