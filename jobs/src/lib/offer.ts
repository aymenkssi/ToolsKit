import type { Contract } from "./contract.ts";
import type { Place } from "./geo.ts";

export interface Salary { min?: number; max?: number; currency: string }

export interface Offer {
  _id: string;
  /** Which source and which list it was read from; closing works list by list. */
  source: string;
  board: string;
  sourceId?: string;
  url: string;
  title: string;
  company: string;
  places: Place[];
  remote?: "remote" | "hybrid" | "onsite";
  contract?: Contract;
  partTime?: boolean;
  /** Gross, per year. */
  salary?: Salary;
  salaryText?: string;
  description: string;
  postedAt: Date;
  /** False when the source gives no date and postedAt is the day we first saw it. */
  dated: boolean;
  firstSeen: Date;
  lastSeen: Date;
  /** Shown on the site: open, and not a second copy of the same offer. */
  live: boolean;
  closedAt?: Date;
  dupKey: string;
  terms: string[];
  body: string[];
  placeKeys: string[];
}

export type Card = Pick<Offer, "_id" | "title" | "company" | "places" | "remote" | "contract" | "partTime" | "salary" | "salaryText" | "postedAt" | "dated">;
