import { Pool } from "pg";
import { env } from "./env.js"

export const pool = new Pool({
    connectionString: env.databaseUrl,
    max: 5,

    //     Imagine 100 users send requests to your backend.
    // A naive implementation might try to create 100 independent database connections.
    // That introduces unnecessary connection overhead and can exhaust the database's connection limit.
    // Instead, our Pool maintains a limited collection of reusable connections. For now only 5


    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
    enableChannelBinding: true,
})

//for much longer idle connections

pool.on("error", (error) => {
    console.error(
        "unexpected idle error from postgresSQL client",
        error
    );
});