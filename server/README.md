# أنا كويس — pairing API

Worker + D1. Deploy:

    wrangler d1 create anakois          # put the returned id in wrangler.toml
    wrangler d1 execute anakois --remote --file schema.sql
    wrangler deploy

Local test without an account:

    wrangler d1 execute anakois --local --file schema.sql
    wrangler dev --local --port 8787
    node test-local.mjs
