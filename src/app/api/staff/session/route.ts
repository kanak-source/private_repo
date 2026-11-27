import { NextResponse } from "next/server";
import { cookies } from "next/headers";

import {
  STAFF_SESSION_COOKIE,
} from "@/lib/auth/staff";

import {
  createDevelopmentDemoSession,
  DEMO_SELLER_EMAIL,
  getDevelopmentDemoStaff,
  isDemoSellerCredentials,
} from "@/lib/auth/demo-session";

const sessionDurationMs =
  5 * 24 * 60 * 60 * 1000;

function isDemoModeEnabled() {
  return (
    process.env.NODE_ENV === "development" ||
    process.env.KBM_DEMO_MODE === "true"
  );
}

export async function POST(
  request: Request,
) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      {
        error: "Invalid sign-in request.",
      },
      {
        status: 400,
      },
    );
  }

  const credentials =
    body &&
    typeof body === "object" &&
    !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : {};

  const email =
    typeof credentials.email === "string"
      ? credentials.email
          .trim()
          .toLowerCase()
      : "";

  // ==================================================
  // DEMO SELLER LOGIN
  // ==================================================
  //
  // Handle this BEFORE loading Firebase.
  //
  // ==================================================

  if (email === DEMO_SELLER_EMAIL) {
    if (!isDemoModeEnabled()) {
      return NextResponse.json(
        {
          error:
            "The demo seller account is disabled.",
        },
        {
          status: 403,
        },
      );
    }

    if (
      !isDemoSellerCredentials(
        email,
        credentials.password,
      )
    ) {
      return NextResponse.json(
        {
          error:
            "Invalid demo seller credentials.",
        },
        {
          status: 401,
        },
      );
    }

    try {
      const demoSession =
        createDevelopmentDemoSession();

      const response =
        NextResponse.json({
          ok: true,
          role: "seller",
          demo: true,
        });

      response.cookies.set(
        STAFF_SESSION_COOKIE,
        demoSession.value,
        {
          httpOnly: true,
          secure:
            process.env.NODE_ENV ===
            "production",
          sameSite: "lax",
          path: "/",
          maxAge: demoSession.maxAge,
        },
      );

      return response;
    } catch (error) {
      console.error(
        "Demo seller session error:",
        error,
      );

      return NextResponse.json(
        {
          error:
            "Could not start demo seller session.",
        },
        {
          status: 500,
        },
      );
    }
  }

  // ==================================================
  // REAL FIREBASE STAFF LOGIN
  // ==================================================

  const idToken =
    "idToken" in credentials
      ? credentials.idToken
      : null;

  if (
    typeof idToken !== "string" ||
    !idToken
  ) {
    return NextResponse.json(
      {
        error:
          "Please sign in and try again.",
      },
      {
        status: 400,
      },
    );
  }

  try {
    // Import Firebase code ONLY for real staff.
    const { getFirebaseAuth } =
      await import("@/lib/firebase/admin");

    const { hasAuthorizedStaff } =
      await import("@/lib/auth/staff");

    const auth = getFirebaseAuth();

    const decodedToken =
      await auth.verifyIdToken(
        idToken,
        true,
      );

    const staffEmail =
      decodedToken.email?.toLowerCase();

    if (
      !staffEmail ||
      !(await hasAuthorizedStaff(
        staffEmail,
      ))
    ) {
      return NextResponse.json(
        {
          error:
            "This account is not authorized for seller access.",
        },
        {
          status: 403,
        },
      );
    }

    const sessionCookie =
      await auth.createSessionCookie(
        idToken,
        {
          expiresIn:
            sessionDurationMs,
        },
      );

    const response =
      NextResponse.json({
        ok: true,
      });

    response.cookies.set(
      STAFF_SESSION_COOKIE,
      sessionCookie,
      {
        httpOnly: true,
        secure:
          process.env.NODE_ENV ===
          "production",
        sameSite: "lax",
        path: "/",
        maxAge:
          sessionDurationMs / 1000,
      },
    );

    return response;
  } catch (error) {
    console.error(
      "Staff sign-in session error:",
      error,
    );

    return NextResponse.json(
      {
        error:
          "Could not start a staff session.",
      },
      {
        status: 401,
      },
    );
  }
}

export async function DELETE() {
  const currentSession = (
    await cookies()
  ).get(
    STAFF_SESSION_COOKIE,
  )?.value;

  const isDemoSession =
    currentSession
      ? Boolean(
          getDevelopmentDemoStaff(
            currentSession,
          ),
        )
      : false;

  const response =
    NextResponse.json({
      ok: true,
      demo: isDemoSession,
    });

  response.cookies.set(
    STAFF_SESSION_COOKIE,
    "",
    {
      httpOnly: true,
      secure:
        process.env.NODE_ENV ===
        "production",
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    },
  );

  return response;
}