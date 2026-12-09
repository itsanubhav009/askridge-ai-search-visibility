import type { Metadata } from "next"
import { CheckRunner } from "./check-runner"

export const metadata: Metadata = {
  title: "Run a visibility check",
  description:
    "Enter a business name, city, category and website. Askridge writes the questions a customer would ask, puts them to every connected AI model and scores what comes back.",
  alternates: { canonical: "/check" },
}

export default function CheckPage() {
  return <CheckRunner />
}
