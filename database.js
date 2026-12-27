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
  async deleteGuest(id){
   const tables=['drink_orders','drink_choices','guestbook','invitation_visits'];
   if(!postgres){
    connection.exec('BEGIN IMMEDIATE');
    try{for(const table of tables)connection.prepare('DELETE FROM '+table+' WHERE guest_id=?').run(id);const result=connection.prepare('DELETE FROM guests WHERE id=?').run(id);connection.exec('COMMIT');return {changes:result.changes}}
    catch(error){connection.exec('ROLLBACK');throw error}
   }
   const client=connection.connect?await connection.connect():connection;
   try{await client.query('BEGIN');for(const table of tables)await client.query('DELETE FROM '+table+' WHERE guest_id=$1',[id]);const result=await client.query('DELETE FROM guests WHERE id=$1',[id]);await client.query('COMMIT');return {changes:result.rowCount}}
   catch(error){await client.query('ROLLBACK');throw error}finally{if(client!==connection)client.release()}
  },
  async close(){if(postgres)await connection.end();else connection.close()}
 };
}
module.exports={createDatabase};
