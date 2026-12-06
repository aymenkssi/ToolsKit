import { notFound } from "next/navigation";

// The proxy rewrites every unknown address here, so it always answers with a real 404.
export default function Missing() {
  notFound();
}
