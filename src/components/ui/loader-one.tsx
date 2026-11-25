import React from 'react'
import { motion } from "framer-motion";

const LoaderOne = () => {
    return (
        <div className="flex items-center gap-1">
            {[...Array(3)].map((_, i) => (
                <motion.div
                    key={i}
                    className="h-2 w-2 rounded-full"
                    style={{
                        background: ["#1B65F8", "#0D9FFC", "#00DCFF"][i],
                    }}
                    animate={{ y: [0, -6, 0] }}
                    transition={{
                        duration: 0.6,
                        repeat: Infinity,
                        delay: i * 0.15,
                        ease: "easeInOut",
                    }}
                />
            ))}
        </div>
    )
}

export default LoaderOne
