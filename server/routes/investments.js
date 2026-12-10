import {randomBytes,scrypt as deriveKey,timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
import express from 'express';
import mongoose from 'mongoose';
import {createMongoSessionMiddleware} from '../config/session.js';
import {trustedRequest} from '../middleware/trustedRequest.js';
const scrypt=promisify(deriveKey);
const sectors=['Technology','Tourism','Education','Food & Beverage','Retail','Manufacturing','Healthcare','Other'];
const locations=['Duqm','Sohar','Muscat','Salalah','Nizwa','Sur','Other'];
const str=(max=120)=>({type:String,required:true,trim:true,maxlength:max});
const money={type:Number,required:true,min:1,max:1e9};
const common={fullName:str(),email:{...str(254),match:/^[^\s@]+@[^\s@]+\.[^\s@]+$/},phone:str(30)};
const projectSchema=new mongoose.Schema({...common,businessName:str(),sector:{...str(),enum:sectors},location:{...str(),enum:locations},stage:{...str(),enum:['Idea','Startup','Growing','Established']},amount:money,description:str(2000),purpose:str(1000),shareWithInvestors:{type:Boolean,default:false}},{timestamps:true});
const investorSchema=new mongoose.Schema({...common,investorType:{...str(),enum:['Individual','Company']},sectors:{type:[{type:String,enum:sectors}],validate:a=>a.length>0},locations:{type:[{type:String,enum:locations}],validate:a=>a.length>0},minAmount:money,maxAmount:money,experience:{...str(),enum:['New investor','Experienced investor']},preferences:{type:String,trim:true,maxlength:2000}},{timestamps:true});
investorSchema.pre('validate',function(next){if(this.maxAmount<this.minAmount)this.invalidate('maxAmount','Maximum must be at least minimum');next()});
export function createInvestmentRouter({connection=mongoose.connection,env=process.env,allowedOrigins=new Set()}={}) {
const app=express.Router();
app.use(trustedRequest(allowedOrigins));
const attempts=new Map();
app.use((req,res,next)=>{
  if(req.method!=='POST'||!['/login','/register'].includes(req.path))return next();
  const now=Date.now();for(const [key,entry] of attempts)if(entry.until<=now)attempts.delete(key);
  const key=req.ip,entry=attempts.get(key)||{count:0,until:now+15*60*1000};
  if(++entry.count>30){res.set('Retry-After',String(Math.ceil((entry.until-now)/1000)));return res.status(429).json({message:'طلبات كثيرة. يرجى الانتظار ثم المحاولة.'});}
  attempts.set(key,entry);next();
});
app.use(createMongoSessionMiddleware({connection,env}));
const Project=connection.models.InvestmentProject||connection.model('InvestmentProject',projectSchema);
const Investor=connection.models.Investor||connection.model('Investor',investorSchema);
const Account=connection.models.InvestmentAccount||connection.model('InvestmentAccount',new mongoose.Schema({email:{type:String,unique:true},hash:String,role:String,profileId:mongoose.Schema.Types.ObjectId}));
const Request=connection.models.InvestmentRequest||connection.model('InvestmentRequest',new mongoose.Schema({from:{type:mongoose.Schema.Types.ObjectId,required:true},to:{type:mongoose.Schema.Types.ObjectId,required:true},status:{type:String,enum:['pending','accepted','rejected'],default:'pending'}},{timestamps:true}).index({from:1,to:1},{unique:true}));
const pick=(body,keys)=>Object.fromEntries(keys.filter(k=>Object.hasOwn(body,k)).map(k=>[k,body[k]]));
async function session(req,a){
  const userId=req.session.userId;
  await new Promise((resolve,reject)=>req.session.regenerate(e=>e?reject(e):resolve()));
  if(userId)req.session.userId=userId;
  req.session.investmentAccountId=String(a._id);
  await new Promise((resolve,reject)=>req.session.save(e=>e?reject(e):resolve()));
  return {authenticated:true,role:a.role};
}
async function auth(req,res,next){try{
  req.account=req.session.investmentAccountId&&await Account.findById(req.session.investmentAccountId);
  if(!req.account)return res.status(401).json({message:'يرجى تسجيل الدخول'});next();
}catch(e){next(e)}}
app.get('/session',async(req,res,next)=>{try{
  const a=req.session.investmentAccountId&&await Account.findById(req.session.investmentAccountId);
  res.json(a?{authenticated:true,role:a.role}:{authenticated:false});
}catch(e){next(e)}});
app.post('/register',async(req,res,next)=>{let a,p;try{const {role,password}=req.body;if(req.body.consent!==true)return res.status(400).json({message:'يرجى الموافقة على حفظ البيانات ومشاركتها وفق الاختيار.'});const email=String(req.body.email||'').trim().toLowerCase();if(!['owner','investor'].includes(role)||typeof password!=='string'||password.length<8||password.length>128)return res.status(400).json({message:'تحقق من نوع الحساب وكلمة المرور (8 أحرف على الأقل)'});if(role==='owner'&&req.body.shareWithInvestors!==true)return res.status(400).json({message:'يجب الموافقة على مشاركة بيانات المشروع مع المستثمرين'});const salt=randomBytes(16).toString('hex');a=await Account.create({email,role,hash:salt+':'+(await scrypt(password,salt,64)).toString('hex')});const keys=role==='owner'?['fullName','email','phone','businessName','sector','location','stage','amount','description','purpose','shareWithInvestors']:['fullName','email','phone','investorType','sectors','locations','minAmount','maxAmount','experience','preferences'];p=await (role==='owner'?Project:Investor).create({...pick(req.body,keys),email});a.profileId=p._id;await a.save();res.status(201).json(await session(req,a))}catch(e){if(a){await Account.deleteOne({_id:a._id});if(p)await p.deleteOne()}if(e.code===11000)return res.status(409).json({message:'البريد مسجل بالفعل'});next(e)}});
app.post('/login',async(req,res,next)=>{try{const a=await Account.findOne({email:String(req.body.email||'').trim().toLowerCase()});const pw=req.body.password;if(!a||typeof pw!=='string'||pw.length>128)return res.status(401).json({message:'بيانات الدخول غير صحيحة'});const [salt,hash]=a.hash.split(':');if(!timingSafeEqual(Buffer.from(hash,'hex'),(await scrypt(pw,salt,64))))return res.status(401).json({message:'بيانات الدخول غير صحيحة'});res.json(await session(req,a))}catch(e){next(e)}});
app.post('/logout',auth,async(req,res,next)=>{try{delete req.session.investmentAccountId;await new Promise((resolve,reject)=>req.session.save(e=>e?reject(e):resolve()));res.json({ok:true})}catch(e){next(e)}});
async function candidates(a){const own=a.role==='owner';const p=await (own?Project:Investor).findById(a.profileId);if(!p)return [];const accounts=await Account.find({role:own?'investor':'owner',profileId:{$exists:true}}).limit(500);const profiles=await (own?Investor:Project).find({_id:{$in:accounts.map(x=>x.profileId)}});return accounts.flatMap(x=>{const q=profiles.find(y=>y.id===String(x.profileId));if(!q)return [];const project=own?p:q, investor=own?q:p;if(project.amount<investor.minAmount||project.amount>investor.maxAmount)return [];const score=40+(investor.sectors.includes(project.sector)?35:0)+(investor.locations.includes(project.location)?25:0);return [{id:x.id,score}]}).sort((a,b)=>b.score-a.score)}
app.get('/projects',auth,async(req,res,next)=>{try{if(req.account.role!=='investor')return res.sendStatus(403);const investor=await Investor.findById(req.account.profileId);if(!investor)return res.sendStatus(403);const accounts=await Account.find({role:'owner',profileId:{$exists:true}}).select('_id profileId').lean();const ids=new Map(accounts.map(a=>[String(a.profileId),String(a._id)]));const projects=await Project.find({_id:{$in:accounts.map(a=>a.profileId)}}).select('businessName sector location stage amount description purpose fullName email phone createdAt shareWithInvestors').sort({createdAt:-1}).lean();res.json(projects.map(p=>({id:ids.get(String(p._id)),businessName:p.businessName,sector:p.sector,location:p.location,stage:p.stage,amount:p.amount,description:p.description,purpose:p.purpose,createdAt:p.createdAt,...(p.shareWithInvestors===true?{fullName:p.fullName,email:p.email,phone:p.phone}:{}),score:(p.amount>=investor.minAmount&&p.amount<=investor.maxAmount?40:0)+(investor.sectors.includes(p.sector)?35:0)+(investor.locations.includes(p.location)?25:0)})))}catch(e){next(e)}});
app.get('/matches',auth,async(req,res,next)=>{try{res.json((await candidates(req.account)).slice(0,30))}catch(e){next(e)}});
app.post('/requests',auth,async(req,res,next)=>{try{const to=req.body.to;if(typeof to!=='string'||!mongoose.isValidObjectId(to)||!(req.account.role==='investor'?await Account.exists({_id:to,role:'owner',profileId:{$exists:true}}):(await candidates(req.account)).some(x=>x.id===to)))return res.status(403).json({message:'غير متاح'});const from=req.account._id;await Request.findOneAndUpdate({from,to},{$setOnInsert:{from,to,status:'pending'}},{upsert:true});res.json({ok:true})}catch(e){next(e)}});
app.get('/requests',auth,async(req,res,next)=>{try{const id=req.account._id;const rows=await Request.find({$or:[{from:id},{to:id}]}).lean();res.json(await Promise.all(rows.map(async r=>{const incoming=String(r.to)===String(id);let contact;if(r.status==='accepted'){const a=await Account.findById(incoming?r.from:r.to);const p=a&&await (a.role==='owner'?Project:Investor).findById(a.profileId);if(p)contact={name:p.fullName,email:p.email,phone:p.phone}}return {id:r._id,incoming,status:r.status,contact}})))}catch(e){next(e)}});
app.patch('/requests/:id',auth,async(req,res,next)=>{try{if(!mongoose.isValidObjectId(req.params.id)||!['accepted','rejected'].includes(req.body.status))return res.sendStatus(400);const r=await Request.findOneAndUpdate({_id:req.params.id,to:req.account._id,status:'pending'},{status:req.body.status});if(!r)return res.sendStatus(404);res.json({ok:true})}catch(e){next(e)}});
app.use((err,req,res,next)=>{if(err.name==='ValidationError'||err.name==='CastError')return res.status(400).json({message:"تحقق من البيانات المدخلة"});if(err.code===11000)return res.status(409).json({message:'الطلب موجود بالفعل'});console.error('Investment API:',err.name);res.status(500).json({message:'Server error. Please try again.'})});

return app;
}
