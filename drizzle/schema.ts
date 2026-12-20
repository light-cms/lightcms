import {
  pgTable,
  text,
  timestamp,
  index,
  foreignKey,
  unique,
  boolean,
  integer,
  jsonb,
  uniqueIndex,
  primaryKey,
  bigint,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const greetedUsers = pgTable("greeted_users", {
  userId: text("user_id").primaryKey().notNull(),
  greetedAt: timestamp("greeted_at", { withTimezone: true, mode: "string" }).defaultNow().notNull(),
});

export const jwks = pgTable("jwks", {
  id: text().primaryKey().notNull(),
  publicKey: text("public_key").notNull(),
  privateKey: text("private_key").notNull(),
  createdAt: timestamp("created_at", { mode: "string" }).notNull(),
  expiresAt: timestamp("expires_at", { mode: "string" }),
  alg: text(),
  crv: text(),
});

export const account = pgTable(
  "account",
  {
    id: text().primaryKey().notNull(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id").notNull(),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { mode: "string" }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { mode: "string" }),
    scope: text(),
    password: text(),
    createdAt: timestamp("created_at", { mode: "string" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: "string" }).notNull(),
  },
  (table) => [
    index("account_userId_idx").using("btree", table.userId.asc().nullsLast().op("text_ops")),
    foreignKey({
      columns: [table.userId],
      foreignColumns: [user.id],
      name: "account_user_id_user_id_fk",
    }).onDelete("cascade"),
  ],
);

export const verification = pgTable(
  "verification",
  {
    id: text().primaryKey().notNull(),
    identifier: text().notNull(),
    value: text().notNull(),
    expiresAt: timestamp("expires_at", { mode: "string" }).notNull(),
    createdAt: timestamp("created_at", { mode: "string" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: "string" }).defaultNow().notNull(),
  },
  (table) => [
    index("verification_identifier_idx").using(
      "btree",
      table.identifier.asc().nullsLast().op("text_ops"),
    ),
  ],
);

export const user = pgTable(
  "user",
  {
    id: text().primaryKey().notNull(),
    name: text().notNull(),
    email: text().notNull(),
    emailVerified: boolean("email_verified").default(false).notNull(),
    image: text(),
    createdAt: timestamp("created_at", { mode: "string" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: "string" }).defaultNow().notNull(),
  },
  (table) => [unique("user_email_unique").on(table.email)],
);

export const passkey = pgTable(
  "passkey",
  {
    id: text().primaryKey().notNull(),
    name: text(),
    publicKey: text("public_key").notNull(),
    userId: text("user_id").notNull(),
    credentialId: text("credential_id").notNull(),
    counter: integer().notNull(),
    deviceType: text("device_type").notNull(),
    backedUp: boolean("backed_up").notNull(),
    transports: text(),
    createdAt: timestamp("created_at", { mode: "string" }),
    aaguid: text(),
  },
  (table) => [
    index("passkey_credentialID_idx").using(
      "btree",
      table.credentialId.asc().nullsLast().op("text_ops"),
    ),
    index("passkey_userId_idx").using("btree", table.userId.asc().nullsLast().op("text_ops")),
    foreignKey({
      columns: [table.userId],
      foreignColumns: [user.id],
      name: "passkey_user_id_user_id_fk",
    }).onDelete("cascade"),
  ],
);

export const session = pgTable(
  "session",
  {
    id: text().primaryKey().notNull(),
    expiresAt: timestamp("expires_at", { mode: "string" }).notNull(),
    token: text().notNull(),
    createdAt: timestamp("created_at", { mode: "string" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: "string" }).notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id").notNull(),
  },
  (table) => [
    index("session_userId_idx").using("btree", table.userId.asc().nullsLast().op("text_ops")),
    foreignKey({
      columns: [table.userId],
      foreignColumns: [user.id],
      name: "session_user_id_user_id_fk",
    }).onDelete("cascade"),
    unique("session_token_unique").on(table.token),
  ],
);

export const oauthClientAssertion = pgTable("oauth_client_assertion", {
  id: text().primaryKey().notNull(),
  expiresAt: timestamp("expires_at", { mode: "string" }).notNull(),
});

export const oauthClient = pgTable(
  "oauth_client",
  {
    id: text().primaryKey().notNull(),
    clientId: text("client_id").notNull(),
    clientSecret: text("client_secret"),
    clientDiscoveryId: text("client_discovery_id"),
    disabled: boolean().default(false),
    skipConsent: boolean("skip_consent"),
    enableEndSession: boolean("enable_end_session"),
    subjectType: text("subject_type"),
    scopes: text().array(),
    clientCredentialsScopes: text("client_credentials_scopes").array().default([""]),
    userId: text("user_id"),
    createdAt: timestamp("created_at", { mode: "string" }),
    updatedAt: timestamp("updated_at", { mode: "string" }),
    name: text(),
    uri: text(),
    icon: text(),
    contacts: text().array(),
    tos: text(),
    policy: text(),
    softwareId: text("software_id"),
    softwareVersion: text("software_version"),
    softwareStatement: text("software_statement"),
    redirectUris: text("redirect_uris").array().notNull(),
    postLogoutRedirectUris: text("post_logout_redirect_uris").array(),
    backchannelLogoutUri: text("backchannel_logout_uri"),
    backchannelLogoutSessionRequired: boolean("backchannel_logout_session_required"),
    tokenEndpointAuthMethod: text("token_endpoint_auth_method"),
    applicationType: text("application_type"),
    jwks: text(),
    jwksUri: text("jwks_uri"),
    grantTypes: text("grant_types").array(),
    responseTypes: text("response_types").array(),
    requirePkce: boolean("require_pkce"),
    dpopBoundAccessTokens: boolean("dpop_bound_access_tokens").default(false),
    referenceId: text("reference_id"),
    metadata: jsonb(),
  },
  (table) => [
    index("oauthClient_userId_idx").using("btree", table.userId.asc().nullsLast().op("text_ops")),
    foreignKey({
      columns: [table.userId],
      foreignColumns: [user.id],
      name: "oauth_client_user_id_user_id_fk",
    }).onDelete("cascade"),
    unique("oauth_client_client_id_unique").on(table.clientId),
  ],
);

export const oauthAccessToken = pgTable(
  "oauth_access_token",
  {
    id: text().primaryKey().notNull(),
    token: text().notNull(),
    clientId: text("client_id").notNull(),
    sessionId: text("session_id"),
    userId: text("user_id"),
    referenceId: text("reference_id"),
    authorizationCodeId: text("authorization_code_id"),
    resources: text().array(),
    requestedUserInfoClaims: text("requested_user_info_claims").array(),
    refreshId: text("refresh_id"),
    expiresAt: timestamp("expires_at", { mode: "string" }).notNull(),
    createdAt: timestamp("created_at", { mode: "string" }).notNull(),
    revoked: timestamp({ mode: "string" }),
    confirmation: jsonb(),
    scopes: text().array().notNull(),
  },
  (table) => [
    index("oauthAccessToken_authorizationCodeId_idx").using(
      "btree",
      table.authorizationCodeId.asc().nullsLast().op("text_ops"),
    ),
    index("oauthAccessToken_clientId_idx").using(
      "btree",
      table.clientId.asc().nullsLast().op("text_ops"),
    ),
    index("oauthAccessToken_refreshId_idx").using(
      "btree",
      table.refreshId.asc().nullsLast().op("text_ops"),
    ),
    index("oauthAccessToken_sessionId_idx").using(
      "btree",
      table.sessionId.asc().nullsLast().op("text_ops"),
    ),
    index("oauthAccessToken_userId_idx").using(
      "btree",
      table.userId.asc().nullsLast().op("text_ops"),
    ),
    foreignKey({
      columns: [table.clientId],
      foreignColumns: [oauthClient.clientId],
      name: "oauth_access_token_client_id_oauth_client_client_id_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.sessionId],
      foreignColumns: [session.id],
      name: "oauth_access_token_session_id_session_id_fk",
    }).onDelete("set null"),
    foreignKey({
      columns: [table.userId],
      foreignColumns: [user.id],
      name: "oauth_access_token_user_id_user_id_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.refreshId],
      foreignColumns: [oauthRefreshToken.id],
      name: "oauth_access_token_refresh_id_oauth_refresh_token_id_fk",
    }).onDelete("cascade"),
    unique("oauth_access_token_token_unique").on(table.token),
  ],
);

export const oauthRefreshToken = pgTable(
  "oauth_refresh_token",
  {
    id: text().primaryKey().notNull(),
    token: text().notNull(),
    clientId: text("client_id").notNull(),
    sessionId: text("session_id"),
    userId: text("user_id").notNull(),
    referenceId: text("reference_id"),
    authorizationCodeId: text("authorization_code_id"),
    resources: text().array(),
    requestedUserInfoClaims: text("requested_user_info_claims").array(),
    expiresAt: timestamp("expires_at", { mode: "string" }).notNull(),
    createdAt: timestamp("created_at", { mode: "string" }).notNull(),
    revoked: timestamp({ mode: "string" }),
    rotatedAt: timestamp("rotated_at", { mode: "string" }),
    rotationReplayResponse: text("rotation_replay_response"),
    rotationReplayExpiresAt: timestamp("rotation_replay_expires_at", { mode: "string" }),
    authTime: timestamp("auth_time", { mode: "string" }),
    confirmation: jsonb(),
    scopes: text().array().notNull(),
  },
  (table) => [
    index("oauthRefreshToken_authorizationCodeId_idx").using(
      "btree",
      table.authorizationCodeId.asc().nullsLast().op("text_ops"),
    ),
    index("oauthRefreshToken_clientId_idx").using(
      "btree",
      table.clientId.asc().nullsLast().op("text_ops"),
    ),
    index("oauthRefreshToken_sessionId_idx").using(
      "btree",
      table.sessionId.asc().nullsLast().op("text_ops"),
    ),
    index("oauthRefreshToken_userId_idx").using(
      "btree",
      table.userId.asc().nullsLast().op("text_ops"),
    ),
    foreignKey({
      columns: [table.clientId],
      foreignColumns: [oauthClient.clientId],
      name: "oauth_refresh_token_client_id_oauth_client_client_id_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.sessionId],
      foreignColumns: [session.id],
      name: "oauth_refresh_token_session_id_session_id_fk",
    }).onDelete("set null"),
    foreignKey({
      columns: [table.userId],
      foreignColumns: [user.id],
      name: "oauth_refresh_token_user_id_user_id_fk",
    }).onDelete("cascade"),
    unique("oauth_refresh_token_token_unique").on(table.token),
  ],
);

export const oauthClientResource = pgTable(
  "oauth_client_resource",
  {
    id: text().primaryKey().notNull(),
    clientId: text("client_id").notNull(),
    resourceId: text("resource_id").notNull(),
    metadata: jsonb(),
    createdAt: timestamp("created_at", { mode: "string" }),
  },
  (table) => [
    index("oauthClientResource_clientId_idx").using(
      "btree",
      table.clientId.asc().nullsLast().op("text_ops"),
    ),
    uniqueIndex("oauthClientResource_clientId_resourceId_uidx").using(
      "btree",
      table.clientId.asc().nullsLast().op("text_ops"),
      table.resourceId.asc().nullsLast().op("text_ops"),
    ),
    index("oauthClientResource_resourceId_idx").using(
      "btree",
      table.resourceId.asc().nullsLast().op("text_ops"),
    ),
    foreignKey({
      columns: [table.clientId],
      foreignColumns: [oauthClient.clientId],
      name: "oauth_client_resource_client_id_oauth_client_client_id_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.resourceId],
      foreignColumns: [oauthResource.identifier],
      name: "oauth_client_resource_resource_id_oauth_resource_identifier_fk",
    }).onDelete("cascade"),
  ],
);

export const oauthResource = pgTable(
  "oauth_resource",
  {
    id: text().primaryKey().notNull(),
    identifier: text().notNull(),
    name: text().notNull(),
    accessTokenTtl: integer("access_token_ttl"),
    refreshTokenTtl: integer("refresh_token_ttl"),
    signingAlgorithm: text("signing_algorithm"),
    signingKeyId: text("signing_key_id"),
    allowedScopes: text("allowed_scopes").array(),
    customClaims: jsonb("custom_claims"),
    dpopBoundAccessTokensRequired: boolean("dpop_bound_access_tokens_required").default(false),
    disabled: boolean().default(false),
    createdAt: timestamp("created_at", { mode: "string" }),
    updatedAt: timestamp("updated_at", { mode: "string" }),
    policyVersion: integer("policy_version").default(1),
    metadata: jsonb(),
  },
  (table) => [unique("oauth_resource_identifier_unique").on(table.identifier)],
);

export const oauthConsent = pgTable(
  "oauth_consent",
  {
    id: text().primaryKey().notNull(),
    clientId: text("client_id").notNull(),
    userId: text("user_id"),
    referenceId: text("reference_id"),
    resources: text().array(),
    requestedUserInfoClaims: text("requested_user_info_claims").array(),
    scopes: text().array().notNull(),
    createdAt: timestamp("created_at", { mode: "string" }).notNull(),
    updatedAt: timestamp("updated_at", { mode: "string" }).notNull(),
  },
  (table) => [
    index("oauthConsent_clientId_idx").using(
      "btree",
      table.clientId.asc().nullsLast().op("text_ops"),
    ),
    index("oauthConsent_userId_idx").using("btree", table.userId.asc().nullsLast().op("text_ops")),
    foreignKey({
      columns: [table.clientId],
      foreignColumns: [oauthClient.clientId],
      name: "oauth_consent_client_id_oauth_client_client_id_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.userId],
      foreignColumns: [user.id],
      name: "oauth_consent_user_id_user_id_fk",
    }).onDelete("cascade"),
  ],
);

export const githubInstallation = pgTable(
  "github_installation",
  {
    userId: text("user_id").notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    installationId: bigint("installation_id", { mode: "number" }).notNull(),
    accountLogin: text("account_login").notNull(),
    createdAt: timestamp("created_at", { mode: "string" }).defaultNow().notNull(),
  },
  (table) => [
    index("github_installation_userId_idx").using(
      "btree",
      table.userId.asc().nullsLast().op("text_ops"),
    ),
    foreignKey({
      columns: [table.userId],
      foreignColumns: [user.id],
      name: "github_installation_user_id_user_id_fk",
    }).onDelete("cascade"),
    primaryKey({
      columns: [table.installationId, table.userId],
      name: "github_installation_user_id_installation_id_pk",
    }),
  ],
);
