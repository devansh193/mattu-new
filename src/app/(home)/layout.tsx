import { Footer } from "@/components/Footer";
import { HomeNavbar } from "@/components/HomeNavbar";
import { ScrollTimeline } from "@/components/ScrollTimeline";
import React from "react";

export default function HomeLayout ({children}:{children:React.ReactNode}){
    return(
        <div className="flex flex-col min-h-svh bg-black text-white font-sans">
            <HomeNavbar/>
            <ScrollTimeline/>
            <div className="max-w-5xl mx-auto w-full border-l border-r border-line flex-1 flex flex-col p-4">
            {children}
            </div>
            <Footer/>
            </div>
    )
}