import 'dotenv/config';
import mysql from 'mysql2/promise';
import {MySqlDatabase} from './infrastructure/MySqlDatabase.js';
export const config = {host:process.env.DB_HOST || '127.0.0.1',port:Number(process.env.DB_PORT || 3306),user:process.env.DB_USER || 'root',password:process.env.DB_PASSWORD || '',database:process.env.DB_NAME || 'pegasus_bew',decimalNumbers:true,dateStrings:true,charset:'utf8mb4',timezone:'+07:00'};
export const pool=mysql.createPool({...config,connectionLimit:10});
export const database = new MySqlDatabase(pool);
// Compatibility ports for existing domain modules and database setup scripts.
export const tx = work => database.transaction(work);
export const rows = (sql, args = [], connection = pool) => database.rows(sql, args, connection);
