import Link from "next/link";

export const HomeNavbar = ()=>{
    return(
        <nav className="w-full h-14 border-b border-line">
            <div className="max-w-5xl mx-auto w-full border-l border-r border-line h-full flex items-center justify-between px-4"> 
            <Link href="/" className="font-pixel text-3xl">Kuro</Link>
            </div>
        </nav>
    )
}