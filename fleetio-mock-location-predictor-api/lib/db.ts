import { Pool, PoolConfig } from 'pg';

class Database {
    private static instance: Database;
    private readonly pool: Pool;

    // Private constructor prevents direct instantiation using 'new'
    private constructor() {
        const config: PoolConfig = {
            user: process.env.DB_USER || 'your_user',
            host: process.env.DB_HOST || 'localhost',
            database: process.env.DB_NAME || 'your_db',
            password: process.env.DB_PASSWORD || 'your_password',
            port: parseInt(process.env.DB_PORT || '5432', 10),
            // Pool configuration best practices
            max: 20, // Maximum number of clients in the pool
            idleTimeoutMillis: 30000, // Close idle clients after 30 seconds
            connectionTimeoutMillis: 2000, // Return an error after 2 seconds if connection could not be established
        };

        this.pool = new Pool(config);

        // Attach an error listener to the pool to catch idle client errors
        this.pool.on('error', (err, client) => {
            console.error('Unexpected error on idle PostgreSQL client', err);
        });
    }

    // The static method that controls access to the singleton instance
    public static getInstance(): Database {
        if (!Database.instance) {
            Database.instance = new Database();
        }
        return Database.instance;
    }

    // Expose the pool for querying
    public getPool(): Pool {
        return this.pool;
    }
}

export default Database;