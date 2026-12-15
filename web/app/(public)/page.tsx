import { Hero } from "@rensaar/ui/marketing";
import { messages } from "@/lib/messages";

// A static page: no request-time reads, so it is prerendered whole. The
// site bar above has its 1 action, so the hero does not repeat it.
export default function HomePage() {
  return <Hero title={messages.home.title} lead={messages.home.lead} />;
}
