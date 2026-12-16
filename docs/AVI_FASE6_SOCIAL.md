# Avi · Fase 6 · Social

Branch `claude/gamificacao-avi-2026-12-15`. Switch **`avi_social`** (off; on in development). Needs the game switch too.
Plan: report "Duolingo aplicado à SOJI", Fase 6: opt-in leagues made visible, a two-person streak with one friend, and
sharing the ceremony.

## Decisions (Pedro's poll, 16/12)

| Question | Decision |
|---|---|
| Pieces | All three: leagues on Hoje, two-person streak, share |
| What the friend sees | First name only (plus whether today's mission is done) |
| Reward for the two-person streak | Milestones only (7, 30, 100 days), no XP |
| Share image | Avi + a sentence + the person's own numbers; never company, role or name |

## What it does

**League card on Hoje.**
- In a league, the card shows the place, the size of the league and this week's XP, and links to Progresso › Liga.
- Not in a league, Avi invites the person to join once they have a habit: at least 6 active days in the last 28, with a first game day at least 14 days ago (`leagueInviteDue`).
- "Entrar na liga" uses the existing opt-in (`joinLeague`), so the person is placed on Monday. Pseudonyms and opt-in are unchanged.

**Two-person streak.**
- "Convidar um amigo" creates one code per person (10 characters, no look-alikes) and shares `/app/amigo/<code>` through the share sheet or the clipboard.
- The invite page shows the inviter's first name and a privacy sentence. It refuses: an invalid or used code, the person's own code, when either person is already paired.
- Accepting writes both rows in one transaction (`accountId` is unique, so a race loses cleanly) and removes both people's codes.
- The streak counts the days on which **both** were active, counted back from yesterday. Today counts once both are done; today not done yet never breaks it. It never counts days before the pairing, and has no freezes.
- Milestones 7, 30 and 100 celebrate once per person (`seenMilestone`), with confetti, a "Boa!" button and Share. No XP.
- "Sair" removes both rows, after a confirmation. The friend just stops seeing the card; no message is sent.
- The friend invite shows only after the person's first application, and never at the same time as the league invite. "Agora não" puts either invite off for 14 days on that device.

**Share.**
- The button sits in three places: the apply-done ceremony, the lesson end (once the result is saved) and the friend milestone.
- The server draws a 1080×1350 card at `/app/share/card?kind=apply|lesson|friend` from the signed-in person's own data, never from the query:
  - **apply**: quality applications this week;
  - **lesson**: interview lessons done;
  - **friend**: days in a row together.
- The streak line is added when the streak is more than 1.
- The device share sheet is used when it can share files. Otherwise the image downloads and the text is copied.
- The invite link goes with the text only when invites are on and the person already has an invite code.

## Privacy

- The friend's id never reaches the browser. `friendView` returns only the first name, the shared count and the two "done today" flags.
- Account deletion removes the pair for both people (`friendId` too) and the invite code.
- The data export includes the pairing's start day and the milestone celebrated, without the friend's id.
- The share card holds no company, role, name or e-mail.

## Files

| Kind | Files |
|---|---|
| Rules | `src/lib/app/avi/social.ts` (+ test) |
| Server | `src/lib/app/avi/social-server.ts` (+ Postgres integration test) |
| Actions | `src/app/actions/app-avi-social.ts` |
| UI | `src/components/app/v2/screens/avi/social-cards.tsx`, `friend-accept.tsx` |
| Routes | `(shell)/amigo/[code]/page.tsx`, `(shell)/share/card/route.tsx` |
| Copy | `src/lib/app/copy-avi-social.ts` (pt/en/es) |
| Migration | `20261216100000_avi_social`: tables `AppFriendLink` and `AppFriendInvite`, additive. **Apply in prod before deploying.** |

## Checked

- tsc clean. eslint clean on the new files.
- vitest: all unit tests pass, plus 5/5 integration tests on the local Supabase Postgres (invite, race on accept, shared streak, milestone, leave, league invite).
- Dev on :3130 with the local test account:
  - the league invite, then "Entrar na liga" turns into the league card;
  - the pair card (7 days, "Rui: feito", 7-day milestone);
  - the leave confirmation;
  - the invite page (refusal when already paired, then accept);
  - the share cards (PNG for the three kinds, 400 for an unknown kind).

## Not checked

- The Share button on the apply-done ceremony and the lesson end was not clicked in the browser. The card it fetches was checked.
- The share sheet on a real phone was not tried.
- EN and ES were not viewed on screen.
- An invite link opened while signed out goes through the normal sign-in. That flow does not return to the invite page.
