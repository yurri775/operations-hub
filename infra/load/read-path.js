import http from "k6/http";
import { check, fail, sleep } from "k6";

const origin = __ENV.BASE_URL || "http://127.0.0.1:3000";
if (!/^http:\/\/127\.0\.0\.1:[0-9]{1,5}$/.test(origin)) {
  throw new Error("Use a loopback URL for the isolated synthetic stack.");
}

export const options = {
  scenarios: {
    queue: { executor: "constant-vus", vus: 2, duration: "30s" },
  },
  thresholds: {
    "http_reqs{operation:queue}": ["count>0"],
    "http_req_duration{operation:queue}": ["p(95)<500"],
    "http_req_failed{operation:queue}": ["rate<0.01"],
    "checks{operation:queue}": ["rate>0.99"],
  },
  summaryTrendStats: ["med", "p(95)", "p(99)", "max"],
};

let session;

export default function () {
  if (!session) {
    if (!__ENV.DEMO_PASSWORD) {
      fail("Supply the local synthetic account password via DEMO_PASSWORD.");
    }
    const login = http.post(
      origin + "/api/auth/login",
      JSON.stringify({ email: "admin@example.com", password: __ENV.DEMO_PASSWORD }),
      { headers: { "Content-Type": "application/json" }, tags: { operation: "login" }, redirects: 0 },
    );
    if (login.status !== 200 || !login.cookies.boh_session?.length) {
      fail("Synthetic login failed.");
    }
    session = login.cookies.boh_session[0].value;
  }
  const response = http.get(origin + "/api/requests", {
    cookies: { boh_session: session },
    tags: { operation: "queue" },
    redirects: 0,
  });
  check(response, { "queue returns 200": (result) => result.status === 200 }, { operation: "queue" });
  sleep(1);
}
