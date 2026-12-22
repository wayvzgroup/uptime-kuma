<template>
    <div class="mb-3">
        <label for="wayvz-api-key" class="form-label">{{ $t("API Key") }}</label>
        <HiddenInput
            id="wayvz-api-key"
            v-model="$parent.notification.wayvzApiKey"
            :required="true"
            autocomplete="new-password"
        ></HiddenInput>
        <div class="form-text">{{ $t("wayvzApiKeyDescription") }}</div>
    </div>

    <div class="mb-3">
        <label for="wayvz-sender-id" class="form-label">{{ $t("wayvzSenderId") }}</label>
        <input
            id="wayvz-sender-id"
            v-model="$parent.notification.wayvzSenderId"
            type="text"
            maxlength="15"
            pattern="^([A-Za-z0-9]{1,11}|[0-9]{1,15})$"
            class="form-control"
            placeholder="MyBrand"
            required
        />
        <div class="form-text">{{ $t("wayvzSenderIdDescription") }}</div>
    </div>

    <div class="mb-3">
        <label for="wayvz-recipients" class="form-label">{{ $t("Recipient Number") }}</label>
        <input
            id="wayvz-recipients"
            v-model="$parent.notification.wayvzRecipients"
            type="text"
            class="form-control"
            placeholder="971501234567"
            required
        />
        <div class="form-text">{{ $t("wayvzRecipientsDescription") }}</div>
    </div>

    <div class="mb-3">
        <i18n-t tag="p" keypath="More info on:" style="margin-top: 8px">
            <a href="https://api.wayvzgroup.com/docs" target="_blank">https://api.wayvzgroup.com/docs</a>
        </i18n-t>
    </div>
</template>

<script>
import HiddenInput from "../HiddenInput.vue";

export default {
    components: {
        HiddenInput,
    },
};
</script>
