import { json } from "@netlify/remix-runtime";

export async function loader() {
  throw json(null, { status: 404 });
}

export default function NotFoundRoute() {
  return null;
}
