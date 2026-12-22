const { describe, test, beforeEach, afterEach, mock } = require("node:test");
const assert = require("node:assert");
const axios = require("axios");

const WAYVZ = require("../../../server/notification-providers/wayvz");

describe("WAYVZ SMS notification provider", () => {
    let requests;
    let reply;

    beforeEach(() => {
        requests = [];
        reply = {
            messages: [{ messageId: "m1", to: "971501234567", status: { groupName: "PENDING" } }],
        };
        mock.method(axios, "post", async (url, data, config) => {
            requests.push({ url, data, config });
            return { status: 202, data: reply };
        });
    });

    afterEach(() => mock.restoreAll());

    const notification = {
        wayvzApiKey: "sk_test_abc",
        wayvzSenderId: " MyBrand ",
        wayvzRecipients: "+971 50 123 4567, 00971501234567; 966500000000",
    };

    test("send() posts one message with all destinations and a Bearer key", async () => {
        const result = await new WAYVZ().send(notification, "[Shop] [🔴 Down] timeout");

        assert.strictEqual(result, "Sent Successfully.");
        assert.strictEqual(requests.length, 1);
        assert.strictEqual(requests[0].url, "https://api.wayvzgroup.com/v1/messages");
        assert.deepStrictEqual(requests[0].data, {
            messages: [
                {
                    sender: "MyBrand",
                    destinations: [{ to: "971501234567" }, { to: "966500000000" }],
                    content: { text: "[Shop] [🔴 Down] timeout" },
                },
            ],
            options: { type: "transactional" },
        });
        assert.strictEqual(requests[0].config.headers.Authorization, "Bearer sk_test_abc");
        assert.strictEqual(requests[0].config.headers["Content-Type"], "application/json");
        assert.strictEqual(requests[0].config.headers.Accept, "application/json");
    });

    test("send() fails when a destination comes back REJECTED", async () => {
        reply = {
            messages: [
                { messageId: "m1", to: "971501234567", status: { groupName: "PENDING" } },
                {
                    messageId: "m2",
                    to: "966500000000",
                    status: { groupName: "REJECTED", description: "Destination not supported" },
                },
            ],
        };
        await assert.rejects(
            new WAYVZ().send(notification, "Test"),
            /rejected the number\(s\): 966500000000 \(Destination not supported\)/
        );
    });

    test("send() reports the API error code and HTTP status", async () => {
        mock.method(axios, "post", async () => {
            const error = new Error("Request failed with status code 401");
            error.response = {
                status: 401,
                statusText: "Unauthorized",
                data: { error: { code: "INVALID_API_KEY", message: "The API key is not valid." } },
            };
            throw error;
        });
        await assert.rejects(new WAYVZ().send(notification, "Test"), /HTTP 401 Unauthorized.*INVALID_API_KEY/);
    });

    test("send() splits more than 1000 numbers into several requests", async () => {
        const many = Array.from({ length: 1001 }, (_, i) => String(971500000000 + i)).join(",");
        await new WAYVZ().send({ ...notification, wayvzRecipients: many }, "Test");
        assert.strictEqual(requests.length, 2);
        assert.strictEqual(requests[0].data.messages[0].destinations.length, 1000);
        assert.deepStrictEqual(requests[1].data.messages[0].destinations, [{ to: "971500001000" }]);
    });

    test("send() cuts the text to 1600 characters", async () => {
        await new WAYVZ().send(notification, "x".repeat(2000));
        assert.strictEqual(requests[0].data.messages[0].content.text.length, 1600);
    });

    test("send() throws on an invalid sender ID without calling the API", async () => {
        await assert.rejects(
            new WAYVZ().send({ ...notification, wayvzSenderId: "Too-Long-Sender" }, "Test"),
            /Invalid WAYVZ sender ID/
        );
        assert.strictEqual(requests.length, 0);
    });

    test("isValidSender() accepts 11 letters or digits, or up to 15 digits", () => {
        const provider = new WAYVZ();
        assert.strictEqual(provider.isValidSender("MyBrand2026"), true);
        assert.strictEqual(provider.isValidSender("971501234567890"), true);
        assert.strictEqual(provider.isValidSender("MyBrand20261"), false);
        assert.strictEqual(provider.isValidSender("9715012345678901"), false);
        assert.strictEqual(provider.isValidSender(""), false);
    });

    test("send() throws on an invalid number and lists it", async () => {
        await assert.rejects(
            new WAYVZ().send({ ...notification, wayvzRecipients: "971501234567, 12ab" }, "Test"),
            /Invalid recipient phone number\(s\): 12ab/
        );
        assert.strictEqual(requests.length, 0);
    });

    test("send() throws when no number is given", async () => {
        await assert.rejects(
            new WAYVZ().send({ ...notification, wayvzRecipients: " , " }, "Test"),
            /No valid recipient/
        );
    });
});
