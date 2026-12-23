// Imported first: settings that are always the same on Netlify, so they don't have to be typed into the dashboard.
const set = (k: string, v: string) => { process.env[k] ||= v }
set('NODE_ENV', 'production')
set('SERVERLESS', 'true')
set('STORAGE_DRIVER', 'db')
set('CLIENT_IP_HEADER', 'x-nf-client-connection-ip')
set('CORS_ORIGIN', 'https://www.klay.digital,https://klay.digital,https://klay-digital.pages.dev')   // where the website may call from
set('MAIL_FROM', 'KLAY Website <onboarding@resend.dev>')   // Resend's test sender; replace in the dashboard once klay.digital is verified
set('NOTIFY_TO', 'connectwithklay@gmail.com')
if (process.env.RESEND_API_KEY) set('SMTP_URL', `smtps://resend:${encodeURIComponent(process.env.RESEND_API_KEY)}@smtp.resend.com:465`)
