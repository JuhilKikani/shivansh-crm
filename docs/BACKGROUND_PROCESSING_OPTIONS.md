# Background processing options

| Option | Availability and cost | Reliability |
| --- | --- | --- |
| Local or administrator-triggered bounded work | Uses the existing application and Firestore quota. Local synthetic execution works on the emulator. | Work advances during a request or local execution. A later invocation can reclaim an expired lease. |
| Separate worker on an existing host | Requires an authorized host, maintenance and monitoring. Cost depends on the host and usage. | Can run continuously if the host, credentials and restart supervision are reliable. |
| Vercel Function and cron | Subject to plan eligibility, duration, usage and schedule limits. Check the current terms before selecting a plan. | Bounded HTTP execution. Hobby cron cadence is unsuitable for prompt conversation processing. |
| Managed queue and worker | Firebase Functions deployment requires a billing account. Usage and operations depend on the chosen product. | Supports managed retries, monitoring and delivery mechanisms after deployment and verification. |

Phase 3 uses bounded processing and manual recovery against the local emulator. Durable data remains in Firestore between invocations. When the local server is offline, pending work waits for the next authorized invocation. Future webhook acknowledgements need a reachable receiver, and polling, proactive retry and retention need a scheduler. A production runtime, alerting, budgets and response-time targets remain pending. References reviewed 10 December 2026. [Firestore quota](https://firebase.google.com/docs/firestore/quotas) ? [Firebase billing](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans) ? [Firebase Hosting and Functions](https://firebase.google.com/docs/hosting/serverless-overview) ? [Vercel limits](https://vercel.com/docs/limits) ? [Vercel scheduled functions](https://vercel.com/docs/cron-jobs)
