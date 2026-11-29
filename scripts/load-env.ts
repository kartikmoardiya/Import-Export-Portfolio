import { config } from "dotenv";

// Scripts run outside Next.js, so load .env.local (then .env) ourselves.
config({ path: ".env.local", quiet: true });
config({ quiet: true });
