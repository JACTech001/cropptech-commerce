# CroppTech system health monitoring

## Health endpoint

The public health endpoint is:

`https://cropptech-stores.vercel.app/api/health`

It returns HTTP 200 when the application can reach PostgreSQL and HTTP 503 when the database check fails. It deliberately does not expose database connection details or secrets.

## External uptime monitor

Use an external uptime provider (for example, UptimeRobot) so monitoring continues even if the Vercel deployment itself is unavailable.

Create an HTTP(s) monitor with:

- URL: `https://cropptech-stores.vercel.app/api/health`
- Method: GET
- Check interval: 5 minutes (or the shortest interval available on the selected plan)
- Expected status: HTTP 200
- Alert contacts: the CroppTech administrator email address(es)

The monitor should alert on non-200 responses and when the endpoint becomes unreachable, then send a recovery notification when it returns to HTTP 200.

## What this check covers

- Public application route availability
- PostgreSQL connectivity from the deployed application

## What it does not cover

- Individual page or checkout workflows
- Cloudinary upload availability
- Payment-provider/bank-transfer processing
- Vercel build failures before a deployment is live
- Browser-side JavaScript errors

Keep Vercel deployment failure notifications enabled separately. Runtime error clusters and logs can be reviewed in Vercel Observability; on the current Hobby retention window, runtime logs are only retained for about one hour.
