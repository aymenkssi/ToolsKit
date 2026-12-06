"use client";

import { msg } from "@/lib/i18n";
import { createWorkerClient } from "@/lib/worker-client";

/** The qpdf worker (public/workers/qpdf.js): adds or removes a PDF's password. */
export const createQpdf = () => createWorkerClient(() => new Worker("/workers/qpdf.js"));

export type ProtectIn = { bytes: ArrayBuffer; user: string; owner: string; print: boolean; copy: boolean; edit: boolean };

// The worker is plain JavaScript outside the translation scan: its messages are listed here.
export const QPDF_MESSAGES = [
  msg("This PDF already has a password. Remove it first with Unlock PDF."),
  msg("That password isn't right."),
  msg("This PDF needs its password to open."),
];
