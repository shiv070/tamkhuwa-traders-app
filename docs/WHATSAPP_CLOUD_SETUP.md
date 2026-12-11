# WhatsApp Cloud automatic sending setup

## Render environment variables

Set these in the `tamkhuwa-traders-api` Render service under Environment:

```env
MESSAGE_PROVIDER=cloud
WHATSAPP_CLOUD_TOKEN=<permanent-system-user-access-token>
WHATSAPP_PHONE_NUMBER_ID=<numeric-phone-number-id>
WHATSAPP_TEMPLATE_NAME=<exact-approved-template-name>
WHATSAPP_TEMPLATE_LANGUAGE=en
WHATSAPP_TEMPLATE_PARAMETER_NAME=customer_name
WHATSAPP_TEMPLATE_IMAGE_URL=<optional-public-image-url>
WHATSAPP_CLOUD_API_VERSION=v25.0
```

Do not put `WHATSAPP_CLOUD_TOKEN` in GitHub, Expo, or `mobile/.env`.

## Template requirement

For a template body such as:

```text
Thank you {{customer_name}} for shopping at Tamkhuwa Traders!
We truly appreciate your purchase.
For any help, just reply to this message.
```

use:

```env
WHATSAPP_TEMPLATE_PARAMETER_NAME=customer_name
```

The template must be approved in Meta WhatsApp Manager before Cloud sending is enabled.

## Image header

Set `WHATSAPP_TEMPLATE_IMAGE_URL` only when the approved template has an image header and Meta requires a dynamic public image URL.

The local Expo file `mobile/assets/tamkhuwa-thank-you.jpg` is bundled with the app and is not a public Meta Cloud API URL. If the template uses a fixed uploaded image header, leave `WHATSAPP_TEMPLATE_IMAGE_URL` empty unless Meta's template-send payload requires it.

## Verification

After saving variables and redeploying Render, verify:

```text
https://tamkhuwa-traders-api.onrender.com/health
```

Expected Cloud fields:

```json
{"status":"ok","provider":"cloud","cloud_ready":true}
```

Create a customer in the app. Cloud mode should not open WhatsApp and should return `SENT` after Meta accepts the message, or `FAILED` with a stored reason.
