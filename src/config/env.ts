import "dotenv/config"

const databaseUrl = process.env.DATABASE_URL;


if(!databaseUrl){
    throw new Error("database url is not configured");
}

const port = Number(process.env.PORT??3000);

if(!Number.isInteger(port) || port <1 || port > 65535){
    throw new Error("port must be a valid tcp port");
}

export const env = {
    port,
    databaseUrl,
}