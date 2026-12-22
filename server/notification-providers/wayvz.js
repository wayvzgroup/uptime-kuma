const NotificationProvider = require("./notification-provider");
const axios = require("axios");

// The WAYVZ API accepts at most this many destinations per request.
const MAX_DESTINATIONS_PER_REQUEST = 1000;

// The longest text the WAYVZ API accepts for one message (10 SMS parts).
const MAX_TEXT_LENGTH = 1600;

class WAYVZ extends NotificationProvider {
    name = "wayvz";

    /**
     * @inheritdoc
     */
    async send(notification, msg, monitorJSON = null, heartbeatJSON = null) {
        const okMsg = "Sent Successfully.";
        const url = "https://api.wayvzgroup.com/v1/messages";

        const sender = (notification.wayvzSenderId || "").trim();
        if (!this.isValidSender(sender)) {
            throw new Error("Invalid WAYVZ sender ID. Use up to 11 letters or digits, or a number of up to 15 digits.");
        }

        const { recipients, invalid } = this.parseRecipients(notification.wayvzRecipients);
        if (invalid.length > 0) {
            // Fail loudly rather than skip a number: a skipped recipient would never get the alert.
            throw new Error(
                `Invalid recipient phone number(s): ${invalid.join(", ")}. Use international format, for example 971501234567.`
            );
        }
        if (recipients.length === 0) {
            throw new Error("No valid recipient phone number was provided.");
        }

        try {
            let config = {
                headers: {
                    Authorization: `Bearer ${notification.wayvzApiKey}`,
                    "Content-Type": "application/json",
                    Accept: "application/json",
                },
                timeout: 10000,
            };
            config = this.getAxiosConfigWithProxy(config);

            const text = (msg || "").substring(0, MAX_TEXT_LENGTH);
            const rejected = [];

            for (let i = 0; i < recipients.length; i += MAX_DESTINATIONS_PER_REQUEST) {
                const batch = recipients.slice(i, i + MAX_DESTINATIONS_PER_REQUEST);
                const data = {
                    messages: [
                        {
                            sender: sender,
                            destinations: batch.map((to) => ({ to })),
                            content: { text },
                        },
                    ],
                    options: { type: "transactional" },
                };

                const resp = await axios.post(url, data, config);

                // An invalid or unsupported number does not fail the whole request:
                // that destination comes back with the status group REJECTED.
                const messages = resp.data && Array.isArray(resp.data.messages) ? resp.data.messages : [];
                for (const message of messages) {
                    if (message && message.status && message.status.groupName === "REJECTED") {
                        const reason = message.status.description || message.status.name || "rejected";
                        rejected.push(`${String(message.to || "").replace(/^\+/, "")} (${reason})`);
                    }
                }
            }

            if (rejected.length > 0) {
                throw new Error(`WAYVZ rejected the number(s): ${rejected.join(", ")}`);
            }

            return okMsg;
        } catch (error) {
            this.throwGeneralAxiosError(error);
        }
    }

    /**
     * Check the sender ID: up to 11 letters or digits, or a number of up to 15 digits.
     * The sender ID must also be registered on the WAYVZ account.
     * @param {string} sender The sender ID
     * @returns {boolean} True when the sender ID has a valid format
     */
    isValidSender(sender) {
        return /^[A-Za-z0-9]{1,11}$/.test(sender) || /^\d{1,15}$/.test(sender);
    }

    /**
     * Turn the recipient field into a list of numbers in international format
     * (digits only, no + or 00 prefix), which is the format the WAYVZ API expects.
     * @param {string} value Numbers separated by comma, semicolon or newline; spaces inside a number are ignored
     * @returns {{recipients: string[], invalid: string[]}} Unique normalized numbers, and the entries that are not valid numbers
     */
    parseRecipients(value) {
        const recipients = [];
        const invalid = [];
        for (const entry of (value || "").split(/[,;\n]+/)) {
            const raw = entry.trim();
            if (raw === "") {
                continue;
            }
            // Remove spaces and punctuation (a leading + goes with them), then a 00 international prefix.
            const number = raw.replace(/\D/g, "").replace(/^00/, "");
            if (/^\d{7,15}$/.test(number)) {
                if (!recipients.includes(number)) {
                    recipients.push(number);
                }
            } else {
                invalid.push(raw);
            }
        }
        return { recipients, invalid };
    }
}

module.exports = WAYVZ;
