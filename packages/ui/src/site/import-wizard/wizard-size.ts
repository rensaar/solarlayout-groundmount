"use client";

import { createContext, useContext } from "react";
import type { ReviewSize } from "../review-layout/use-review-size";

/** The wizard's arrangement, by its own width. A step on its own is on a desktop. */
export const WizardSize = createContext<ReviewSize>("desktop");

export const useWizardSize = () => useContext(WizardSize);
