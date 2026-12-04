function validateAdvertisement(body){
   if (body == null || typeof body !== "object" || Array.isArray(body)){
   return "Please provide an advertisement object.";
   }
   if (typeof body.title !== "string") {
     return "title must be text.";
   }

   if (body.title.trim() === "") {
     return "Title is required.";
   }
   if (typeof body.sponsor !== "string"){
   return "Sponsor must be text.";
   }
   if (body.sponsor.trim() === "") {
     return "Sponsor is required.";
   }
   return null;
}
export default validateAdvertisement;