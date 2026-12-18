const {DatabaseSync}=require('node:sqlite');
const {Pool,types}=require('pg');
types.setTypeParser(20,value=>Number(value));

// Keep the query interface the same for a local SQLite file and Render PostgreSQL.
function createDatabase({url,filename,pool}={}){
 const postgres=!!(url||pool);
 const connection=postgres?(pool||new Pool({connectionString:url})):new DatabaseSync(filename);
 const sqlFor=sql=>{if(!postgres)return sql;let n=0;return sql.replace(/\?/g,()=>'$'+(++n))};
 async function query(sql,args){
  try{return await connection.query(sqlFor(sql),args)}
  catch(error){if(error.code==='23505')error.message='UNIQUE: '+error.message;throw error}
 }
 return {
  postgres,
  async exec(sql){if(postgres)await query(sql,[]);else connection.exec(sql)},
  prepare(sql){return {
   async get(...args){return postgres?(await query(sql,args)).rows[0]:connection.prepare(sql).get(...args)},
   async all(...args){return postgres?(await query(sql,args)).rows:connection.prepare(sql).all(...args)},
   async run(...args){return postgres?{changes:(await query(sql,args)).rowCount}:connection.prepare(sql).run(...args)}
  }},
  async close(){if(postgres)await connection.end();else connection.close()}
 };
}
module.exports={createDatabase};
