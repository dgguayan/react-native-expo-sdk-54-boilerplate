# Authentication and password recovery

The application uses Supabase Auth for email/password sessions and recovery
tokens. The client never generates, stores, or validates its own reset token.
Supabase consumes the emailed recovery token, creates a short-lived recovery
session, and authorizes the password update. The application then ends that
session globally, with a local sign-out fallback if the network cannot complete
global revocation.

## Recovery routes

- `/(auth)/forgot-password` validates the email, requests the message, and
  always returns the same success copy regardless of whether the account exists.
- `/reset-password` is deliberately outside both protected route groups. A
  Supabase recovery session is authenticated, so placing this screen inside the
  public-only group would remove it as soon as the email link was verified.
- Every callback containing recovery credentials is forced onto
  `/reset-password`, even when Supabase falls back to the configured Site URL.
  Public and protected route groups remain unavailable until recovery is
  completed or explicitly cancelled, so the temporary recovery session cannot
  bypass the password form.
- The auth provider accepts both implicit recovery fragments
  (`access_token`/`refresh_token`) and PKCE `code` callbacks. The root
  navigator removes those values through Expo Router's parameter API as soon
  as the callback is recognized, keeping Router state and browser history in
  sync.
- Native callbacks use `expo-linking`; web callbacks use the current origin.
  Invalid, expired, incomplete, and reused links all produce the same safe
  recovery error.

## Required Supabase configuration

Add every deployed callback to the Supabase Auth redirect allow list:

```text
https://your-production-domain.example/reset-password
https://your-staging-domain.example/reset-password
http://localhost:8081/reset-password
reactnativeexposdk54boilerplate://reset-password
```

Metro may select a different local port. During native development,
`Linking.createURL("reset-password")` can produce an Expo Go development URL;
add the exact URL for the active development environment, and do not use that
temporary URL as a production callback.

Keep the default recovery email template's verified confirmation link, or make
sure a custom template ultimately redirects to one of the allow-listed callback
URLs. Configure a production SMTP provider before launch.

Supabase Auth is the security boundary for:

- recovery token generation, hashing, expiry, and one-time verification;
- server-side email send rate limits;
- password hashing and storage;
- recovery-session validation before `updateUser`.

Set the project's recovery/OTP expiry to the desired 15-60 minute window.

Supabase applies two distinct server limits to recovery mail:

- `/auth/v1/recover` defaults to a 60-second window for the same user.
- The built-in demonstration mailer permits only two combined Auth emails per
  project per hour. This quota is intentionally project-wide, so changing the
  email address does not bypass it.

Configure a custom SMTP provider for production, then review
Authentication > Rate Limits in Supabase. The application keeps only an
in-memory, expiring 60-second cooldown per normalized email. Different email
addresses do not share that client cooldown, network failures do not create a
cooldown, and successful password completion clears the registry. A server
`429` is still respected and shown as an authentication-service limit.

## Password policy

Registration and recovery share `lib/auth-validation.ts`. A valid password has
at least 10 characters, uppercase and lowercase letters, a number, a special
character, and must not match the local common-password denylist. Keep the
Supabase project password policy at least as strict as the client policy so
direct Auth API calls cannot bypass it.

`PasswordField` owns independent visibility state and restores the last text
selection through the cross-platform `selection` prop after `secureTextEntry`
changes. `PasswordStrength` consumes the same
evaluation object used by submit validation, so guidance and enforcement cannot
drift.

## Release checks

Test each configured callback on web, Android, and iOS:

1. Request recovery for both an existing and unknown email and confirm the
   visible response is identical.
2. Open the email link, update the password, and confirm redirect to sign-in.
3. Confirm the old password fails and the new password succeeds.
4. Reopen the used link and confirm it is rejected.
5. Confirm an expired link is rejected and can be replaced.
6. Confirm the resend cooldown, Supabase rate limit, keyboard navigation,
   screen-reader labels, and light/dark presentation.
