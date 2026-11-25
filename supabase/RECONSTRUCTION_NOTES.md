# Reconstructed migration history (DEV ONLY - never `db push` this to production)

The original Lovable migration history was incomplete: base tables and several hand-made changes in prod
were never captured. To make a fresh dev database, the history was repaired. Files added/edited:

| File | What / why |
|---|---|
| `20250614000000_baseline_reconstructed.sql` | Creates the 13 base tables, 2 enums, `update_timestamp()`. Generated from `src/integrations/supabase/types.ts`. |
| `20250620073205_reconstruction_shim_programmes_chapter_name.sql` | `programmes.chapter_name` was added by hand in prod. |
| `20250627052833_reconstruction_shim_drop_vendor_ux_team.sql` | `vendor_ux_team` was dropped by hand in prod before being re-created. |
| `20250716035202_reconstruction_shim_metric_type_check.sql` | Constraint was already widened in prod before a seed insert. |
| `20260401000000_cleanup_legacy_custom_metrics.sql` | Drops the legacy `custom_metrics` table (removed by hand in prod). |
| `20260414141002_reconstruction_shim_hand_made_functions.sql` | 9 functions that exist in prod but no migration creates (bodies from the schema dump). |
| `20260702000000_reconstruction_reconcile_with_prod.sql` | Final fixes: dropped objects, defaults, FKs, unique/check constraints, triggers. |
| `20250701125844_*`, `20250701130415_*` (edited) | Invalid `CREATE POLICY IF NOT EXISTS` commented out (it failed in prod too). |
| `20260507084705_*` (edited) | Insert for a specific prod user made conditional so it is a no-op in dev. |
| `20250614100601`...`20250718065151` (renamed) | 48 files renamed `-` to `_` after the timestamp so the CLI recognises them. |

`lovable-schema-reference.sql` is a schema dump produced by Lovable's assistant. Tables/columns matched; its policy and
trigger names are paraphrased and should NOT be trusted. Replace all of this with a real `supabase db dump` of prod when access exists.

Known unverified: RLS policy semantics vs prod, storage buckets, cron jobs, edge-function secrets.
