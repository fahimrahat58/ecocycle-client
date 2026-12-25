import { betterAuth } from "better-auth";
import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { jwt } from "better-auth/plugins";
import { createAuthMiddleware } from "better-auth/api";
import clientPromise from "./mongodb";
import {
  enforceSignUpPasswordPolicy,
  enforceSignUpRegistrationFieldsPolicy,
} from "./registration-password";
import {
  assertNoWildcardTrustedOriginEnv,
  resolveTrustedOrigins,
} from "./trusted-origins";

assertNoWildcardTrustedOriginEnv();

const client = await clientPromise;
const database = client.db("ecocycle");

// Exact origins only: explicitly configured production/approved preview
// origins plus localhost development. No wildcard *.vercel.app trust.
const trustedOrigins = resolveTrustedOrigins();

const isVercel = !!process.env.VERCEL;
const baseURL = (
  (isVercel
    ? process.env.BETTER_AUTH_URL?.trim()
    : process.env.NEXT_PUBLIC_BETTER_AUTH_URL?.trim() ||
      process.env.BETTER_AUTH_URL?.trim()) ||
  process.env.NEXT_PUBLIC_APP_URL?.trim() ||
  "http://localhost:3000"
).replace(/\/$/, "");

export const auth = betterAuth({
  appName: "EcoCycle",

  baseURL,
  trustedOrigins,

  secret: process.env.BETTER_AUTH_SECRET!,

  database: mongodbAdapter(database),

  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
  },

  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      enforceSignUpPasswordPolicy(ctx.path, ctx.body);
      enforceSignUpRegistrationFieldsPolicy(ctx.path, ctx.body);
    }),
  },

  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      prompt: "select_account",
    },
  },

  user: {
    additionalFields: {
      role: {
        type: "string",
        required: false,
        defaultValue: "CUSTOMER",
        input: false,
      },
      phoneNumber: {
        type: "string",
        required: false,
        input: true,
      },
    },
  },

  plugins: [
    jwt({
      jwt: {
        definePayload: ({ user }) => ({
          sub: user.id,
          email: user.email,
          role: user.role,
        }),
      },
    }),
  ],
});
