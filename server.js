require("dotenv").config();

let express = require("express");
let cors = require("cors");
let http = require("http"); // Socket.IO cannot directly attach to Express. so we create a separate HTTP server then both express and socket.io will use this server. so we can use both in same port
let { Server } = require("socket.io");  //This imports the Server class.  
let { ObjectId } = require("mongodb");  //let { ObjectId } = require("mongodb"); imports ObjectId from MongoDB.
//MongoDB stores IDs like 687baf9fd12345abcde67890. This is not a normal string. Its type is ObjectId.
//When deleting a document using /delete/687baf9fd12345abcde67890, the ID comes from req.params.id as a String.
//So we convert it using new ObjectId(id). Otherwise, MongoDB won't find the document because it expects an ObjectId, not a String.

let { messageCollec, photoCollec } = require("./config/db");  //2 collections is made for msg and photes it exported from db.js
let { upload, cloudinary } = require("./config/cloudinary");

let app = express();
app.use(express.json());
app.use(cors());
//frontend me axios.post so in backend app.post 
app.post("/upload", upload.single("file"),(req,res)=>{ //upload the file in cloudinary 
  let obj = {
    username : req.body.username,  
    caption : req.body.caption,
    file_url : req.file.path,
    file_name : req.file.filename 
  } 
  console.log("h")

  photoCollec.insertOne(obj) //inserting the obj in photo collection in mongodb 
  .then((result) => res.send(result))
  .catch((err) => res.send(err))
}
);

app.get("/files", (req,res)=>{
  photoCollec.find().toArray() //find() returns a MongoDB cursor. toArray() converts the cursor into a JavaScript array.
  .then((result) => res.send(result))
  .catch((err) => res.send(err));
});

app.delete("/delete/:id", (req,res)=>{
  let id = req.params.id;  //req.params contains values from the URL.
  let _id = new ObjectId(id);
  photoCollec.findOne({_id})
  .then((obj)=>{
    cloudinary.uploader.destroy(obj.file_name)  //delete the file from cloudinary
    photoCollec.deleteOne({_id})  //delete the file from mongodb
  })
  .then((result)=>res.send(result))
  .catch((err)=>res.send(err));
});

let httpServer = http.createServer(app);

  //Frontend
    // │
    // ▼
//HTTP Server
   //├── Express APIs
   //└── Socket.IO
let io = new Server(httpServer, { cors: { origin: "*" } });

io.on("connection", (socket) => {
  console.log("Connected:", socket.id);

  socket.on("getHistory", () => {
    messageCollec.find().toArray() 
    .then((result)=> socket.emit("history", result)) 
    .catch((err)=> console.log(err))
  })

  socket.on("message", (data) => {
    messageCollec.insertOne(data);  //data is inserted in db
    io.emit("message", data);
  });

  socket.on("disconnect", () => {
    console.log("Disconnected:", socket.id);
  });
});

httpServer.listen(3000, () => console.log("Server is alive at 3000"));