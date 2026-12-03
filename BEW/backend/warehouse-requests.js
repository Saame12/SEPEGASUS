export function registerWarehouseRequests({route,manager}) {
 for(const [method,path] of [['get',''],['get','/:id'],['post',''],['put','/:id'],['delete','/:id']])
   route(method,'/api/manager/warehouse-requests'+path,async(req,res)=>{manager(req);res.status(501).json({error:'PEGASUS đang phát triển'});});
}
