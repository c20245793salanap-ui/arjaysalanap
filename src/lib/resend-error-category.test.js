import assert from "node:assert/strict";
import test from "node:test";
import {
    getResendErrorCategory,
    getResendStatusCode,
} from "./resend-error-category.js";

test("classifies an invalid API key and retains its HTTP status", () => {
    const error = { name: "invalid_api_key", statusCode: 401 };

    assert.equal(getResendErrorCategory(error), "INVALID_API_KEY");
    assert.equal(getResendStatusCode(error), 401);
});

test("distinguishes unverified sender domains and disallowed test recipients", () => {
    assert.equal(
        getResendErrorCategory({
            statusCode: 403,
            message: "The domain is not verified.",
        }),
        "UNVERIFIED_SENDER_DOMAIN",
    );
    assert.equal(
        getResendErrorCategory({
            statusCode: 403,
            message: "You can only send testing emails to your own email address.",
        }),
        "INVALID_OR_UNAUTHORIZED_RECIPIENT",
    );
});

test("classifies provider failures and transport errors without a status", () => {
    assert.equal(
        getResendErrorCategory({ statusCode: 503 }),
        "RESEND_SERVER_ERROR",
    );
    assert.equal(
        getResendErrorCategory({ statusCode: null, name: "application_error" }),
        "NETWORK_OR_TRANSPORT_ERROR",
    );
    assert.equal(getResendStatusCode({ statusCode: null }), undefined);
});
