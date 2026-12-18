process.env.WEDDING_DB=process.argv[2];
const server=require('../server');
server.listen(0,'127.0.0.1',()=>process.send({port:server.address().port}));
process.on('message',message=>{if(message==='stop')server.close(()=>process.exit(0))});
