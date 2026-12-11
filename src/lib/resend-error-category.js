export function getResendStatusCode(error) {
    const statusCode = Number(error?.statusCode ?? error?.status);
    return Number.isInteger(statusCode) && statusCode >= 100 && statusCode <= 599
        ? statusCode
        : undefined;
}

export function getResendErrorCategory(error) {
    const statusCode = getResendStatusCode(error);
    const errorName = String(error?.name ?? "").toLowerCase();
    const errorMessage = String(error?.message ?? "").toLowerCase();

    if (
        statusCode === 401 ||
        /invalid_api_key|missing_api_key|restricted_api_key/.test(errorName) ||
        (/api.?key/.test(errorMessage) &&
            /(invalid|missing|restricted|unauthorized)/.test(errorMessage))
    ) {
        return "INVALID_API_KEY";
    }

    if (
        /domain.{0,40}(not verified|unverified)|not verified.{0,40}domain/.test(
            errorMessage,
        )
    ) {
        return "UNVERIFIED_SENDER_DOMAIN";
    }

    if (
        /(sender|from address|from email|domain)/.test(errorMessage) &&
        /(invalid|unauthorized|not authorized|not verified|unverified|permission|restricted)/.test(
            errorMessage,
        )
    ) {
        return "UNAUTHORIZED_SENDER";
    }

    if (
        /(recipient|to address|invalid email address|testing email)/.test(
            errorMessage,
        ) &&
        /(invalid|not allowed|not verified|unverified|restricted|only send|own email)/.test(
            errorMessage,
        )
    ) {
        return "INVALID_OR_UNAUTHORIZED_RECIPIENT";
    }

    if (statusCode === 403) return "UNAUTHORIZED_SENDER_OR_DOMAIN";
    if (statusCode === 422) return "RESEND_VALIDATION_REJECTION";
    if (statusCode === 429) return "RESEND_RATE_LIMITED";
    if (statusCode >= 500) return "RESEND_SERVER_ERROR";
    if (!statusCode) return "NETWORK_OR_TRANSPORT_ERROR";
    return "RESEND_API_REJECTION";
}
