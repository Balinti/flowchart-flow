# FlowChart Flow

GitHub PRs for SOPs - Import a checklist/SOP, generate a structured workflow spec, then review, comment, version, diff, and approve it asynchronously; share via a lightweight embed player.

## Features

- **Import SOPs**: Paste Markdown or CSV checklists and automatically generate structured workflow specifications
- **Review & Comment**: Add threaded comments to specific workflow nodes
- **Version & Diff**: Track changes with immutable version snapshots and see exactly what changed
- **Approvals** (Pro): Configure required approvers for workflow changes
- **Embed Player**: Share workflows with a lightweight, embeddable player
- **Audit Trail**: Complete history of all changes, comments, and approvals

## Tech Stack

- **Framework**: Next.js 14 (App Router)
- **Database**: Supabase (PostgreSQL + Auth)
- **Styling**: Tailwind CSS
- **Payments**: Stripe
- **Deployment**: Vercel

## Getting Started

### Prerequisites

- Node.js 18+
- Supabase account
- Stripe account (optional, for billing)

### Installation

1. Clone the repository:
```bash
git clone https://github.com/yourusername/flowchart-flow.git
cd flowchart-flow
```

2. Install dependencies:
```bash
npm install
```

3. Copy the environment example:
```bash
cp .env.example .env.local
```

4. Fill in your environment variables in `.env.local`

5. Run database migrations:
```bash
psql "$DATABASE_URL" -f supabase/migrations/0001_schema.sql
psql "$DATABASE_URL" -f supabase/migrations/0002_rls.sql
```

6. Start the development server:
```bash
npm run dev
```

## Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL | Yes |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anonymous key | Yes |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service role key | Yes |
| `DATABASE_URL` | PostgreSQL connection string | For migrations |
| `STRIPE_SECRET_KEY` | Stripe secret key | Optional |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Stripe publishable key | Optional |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook secret | Optional |
| `OPENAI_API_KEY` | OpenAI API key for AI parsing | Optional |
| `NEXT_PUBLIC_APP_URL` | Application URL | Yes |

## Anonymous Mode

Users can try the app without signing up:
- Create workflows and versions stored in localStorage
- Full editing and local version history
- After signing up, local data is migrated to their account

## Plans

| Feature | Free | Pro | Studio |
|---------|------|-----|--------|
| Workflows | 3 | 50 | Unlimited |
| Versions | Unlimited | Unlimited | Unlimited |
| Comments | Yes | Yes | Yes |
| Approvals | No | Yes | Yes |
| Version Diffs | No | Yes | Yes |
| Unbranded Embeds | No | Yes | Yes |
| AI Credits | 10 | 100/mo | 1000/mo |

## License

MIT
