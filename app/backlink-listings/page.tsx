import { redirect } from "next/navigation";
type Props={searchParams:Promise<{item?:string}>};
export default async function LegacyBacklinkListings({searchParams}:Props){
 const {item}=await searchParams;
 redirect(item?"/directory/"+encodeURIComponent(item):"/directory");
}
