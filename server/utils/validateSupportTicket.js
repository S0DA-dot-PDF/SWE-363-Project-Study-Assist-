export const allowedCategories = [
  "Technical Problem",
  "Account Problem",
  "Content Problem",
  "Other",
];

function validateSupportTicket(body){
   if (body == null || typeof body !== "object" || Array.isArray(body)){
   return "Please provide a ticket object.";
   }
   if (typeof body.subject !== "string") {
     return "Subject must be text.";
   }

   if (body.subject.trim() === "") {
     return "Subject is required.";
   }
   if (typeof body.description !== "string"){
   return "description must be text.";
   }
   if (body.description.trim() === "") {
     return "Description is required.";
   }
   if (typeof body.category !== "string"){
         return "category must be text.";
         }
   if (body.category.trim() === "") {
     return "Category is required.";
   }
   if (!allowedCategories.includes(body.category.trim())) {
     return "Please choose a valid category.";
   }

   return null;
}
export default validateSupportTicket;