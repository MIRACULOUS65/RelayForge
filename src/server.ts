import app from "./app.js";
import { pool } from "./config/database.js";
import { env } from "./config/env.js";


const startServer = async(): Promise<void>=>{
    try{
        //need to verify that PostgresSql is reachable before starting the APO.

        await pool.query("SELECT 1");

        console.log("connected to the neon db successfully!");

        app.listen(env.port,()=>{
            console.log(
                `RelayForge API running at http://localhost:${env.port}`
            );
        });
    } catch(error){
        console.error("failed to start relayforge:",error);

        await pool.end();

        process.exit(1);
    }
};

void startServer();