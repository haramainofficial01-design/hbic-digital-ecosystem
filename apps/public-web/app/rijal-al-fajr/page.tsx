import Form from "./Form";
import { saturday } from "../../lib/fajr";
export const dynamic="force-dynamic";
export const metadata={title:"Register for Rijal al Fajr | Masjid Bilal",alternates:{canonical:"/rijal-al-fajr"}};
export default function Page(){return <Form date={saturday()}/>}
