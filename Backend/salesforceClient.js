const axios = require("axios");

const API_VERSION = "v67.0";

const session = {
    accessToken: null,
    instanceUrl: null
};

async function authenticate() {
    const loginUrl = (process.env.SALESFORCE_LOGIN_URL || "").replace(/\/+$/, "");

    if (!loginUrl || !process.env.SALESFORCE_CLIENT_ID || !process.env.SALESFORCE_CLIENT_SECRET) {
        throw new Error("Missing SALESFORCE_LOGIN_URL, SALESFORCE_CLIENT_ID, or SALESFORCE_CLIENT_SECRET.");
    }

    const params = new URLSearchParams({
        grant_type: "client_credentials",
        client_id: process.env.SALESFORCE_CLIENT_ID.trim(),
        client_secret: process.env.SALESFORCE_CLIENT_SECRET.trim()
    });

    const response = await axios.post(
        `${loginUrl}/services/oauth2/token`,
        params.toString(),
        { headers: { "Content-Type": "application/x-www-form-urlencoded" } }
    );

    session.accessToken = response.data.access_token;
    session.instanceUrl = response.data.instance_url || loginUrl;
}

async function sfRequest(method, apiPath, data = null) {
    if (!session.accessToken || !session.instanceUrl) {
        await authenticate();
    }

    const makeCall = () =>
        axios({
            method,
            url: `${session.instanceUrl}/services/data/${API_VERSION}${apiPath}`,
            data,
            headers: {
                Authorization: `Bearer ${session.accessToken}`,
                "Content-Type": "application/json"
            }
        });

    try {
        return await makeCall();
    } catch (error) {
        if (error.response?.status === 401) {
            await authenticate();
            return await makeCall();
        }
        throw error;
    }
}

async function createTalentCommunityRecord(fields) {
    const response = await sfRequest(
        "POST",
        "/sobjects/Talent_Community_Application__c",
        fields
    );
    return response.data.id;
}

async function uploadAndLinkFile(file, linkedEntityId) {
    const response = await sfRequest("POST", "/sobjects/ContentVersion", {
        Title: file.originalname.replace(/\.[^.]+$/i, ""),
        PathOnClient: file.originalname,
        VersionData: file.buffer.toString("base64"),
        FirstPublishLocationId: linkedEntityId
    });
    return response.data.id;
}

function isConfigured() {
    return Boolean(
        process.env.SALESFORCE_LOGIN_URL &&
        process.env.SALESFORCE_CLIENT_ID &&
        process.env.SALESFORCE_CLIENT_SECRET
    );
}

module.exports = {
    authenticate,
    createTalentCommunityRecord,
    uploadAndLinkFile,
    isConfigured
};