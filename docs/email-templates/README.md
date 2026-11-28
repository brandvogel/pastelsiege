# Account emails in Pastel Siege style

Supabase sends these. To use them: Supabase → **Authentication → Emails → Templates**. For each template below, set the
**Subject**, switch the body to **Source**, paste the whole file in, and **Save**.

| Supabase template | File | Subject |
|---|---|---|
| Confirm sign up | `confirm-signup.html` | Confirm your Pastel Siege account |
| Magic link | `magic-link.html` | Your Pastel Siege sign-in link |
| Reset password | `reset-password.html` | Reset your Pastel Siege password |
| Change email address | `change-email.html` | Confirm your new email for Pastel Siege |
| Invite user | `invite.html` | You’re invited to Pastel Siege |
| Reauthentication | `reauthentication.html` | Your Pastel Siege confirmation code |

Notes
- Keep the `{{ .ConfirmationURL }}`, `{{ .Token }}`, `{{ .Email }}` and `{{ .NewEmail }}` parts exactly as they are:
  Supabase swaps in the real link, code and addresses.
- The logo loads from `https://www.pastelsiege.com/logo.png`. Some email apps hide images until you allow them; the
  emails still read fine without it.
- They're built from tables with inline styles, which is what Gmail, Outlook and Apple Mail need. To change the wording
  or colours, edit `build.mjs` and run `node docs/email-templates/build.mjs docs/email-templates`.
- Send yourself a test after pasting (sign up with a spare address, or use "Forgot password?") and check it in Gmail
  and on your phone.
- Security notifications (password changed and similar) are separate templates in the same place; they can use the
  same look if you want them on.
