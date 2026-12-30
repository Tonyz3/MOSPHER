# Token metadata hosting

Creator launches use the `token-metadata` Supabase Storage bucket. It is public
for wallet and explorer reads, accepts PNG/JPEG/WebP/GIF logos and JSON, and has
a 5 MB object limit. Uploads use random UUID paths and `upsert: false`; browser
clients never receive the service-role key. The bucket was created in the
configured Supabase project after checking that no buckets existed.

`POST /api/solana/metadata` requires an authenticated MOSPHER profile. It
uploads the selected logo (or uses an authenticated creator-owned publication
cover), builds Metaplex-compatible JSON, uploads it with
`Content-Type: application/json`, and verifies the public metadata URL and
image URL before returning the URI. The DBC API validates it again before
building or simulating an unsigned launch transaction.

Standalone launches do not create a publication relationship. Publication
launches use the existing `publication_tokens` relationship after the signed
DBC transaction confirms. The new `tokens.creator_id` column records the token
creator separately from the publication's creator/author.

## Database setup

`20261230120000_token_creator_attribution.sql` has been applied to the
configured production Supabase database and verified with
`npm run supabase:verify`. No new environment variable is required; the
existing server-only Supabase service-role credential and project URL are used.
Do not put the service-role credential in a `NEXT_PUBLIC_` variable.
