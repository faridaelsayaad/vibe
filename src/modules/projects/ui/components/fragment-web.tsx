import { useState } from "react";
import * as React from "react";
import { ExternalLinkIcon, RefreshCcwIcon } from "lucide-react";

import { Fragment } from "@/generated/prisma";
import { Button } from "@/components/ui/button";
import { Hint } from "@/components/hint";


interface Props {
    data: Fragment;
}

export function FragmentWeb({ data }: Props) {
    const [copied, setCopied ] = useState(false);
    const [fragmentKey, setFragmentKey] = useState(0);
    const [isLoading, setIsLoading] = useState(false);
    const [lastChecked, setLastChecked] = useState<Date | null>(null);
    const canEmbed = (() => {
        try {
            const host = new URL(data.sandboxUrl).host;
            // Block known hosts that disallow iframing
            if (host.endsWith("e2b.dev") || host.endsWith("e2b.app")) {
                return false;
            }
            return true;
        } catch {
            return false;
        }
    })();

    const onRefresh = async () => {
        setIsLoading(true);
        setFragmentKey((prev) => prev + 1);
        setLastChecked(new Date());
        
        // Auto-refresh after loading timeout
        setTimeout(() => {
            setIsLoading(false);
        }, 5000);
    };

    // Auto-refresh every 30 seconds for new fragments
    React.useEffect(() => {
        if (!data.sandboxUrl) return;
        
        const autoRefresh = setInterval(() => {
            console.log("🔄 Auto-refreshing sandbox preview...");
            onRefresh();
        }, 30000);
        
        return () => clearInterval(autoRefresh);
    }, [data.sandboxUrl]);

    const handleCopy = () => {
        navigator.clipboard.writeText(data.sandboxUrl);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    return (
        <div className="flex flex-col w-full h-full">
            <div className="p-2 border-b bg-sidebar flex items-center gap-x-2">
                <Hint text="Refresh" side="bottom" align="start">
                    <Button size="sm" variant="outline" onClick={onRefresh} disabled={isLoading}>
                        <RefreshCcwIcon className={isLoading ? "animate-spin" : ""} />
                    </Button>
                </Hint>
                <Hint text="Click to copy" side="bottom">
                    <Button
                        size="sm"
                        variant="outline"
                        onClick={handleCopy}
                        disabled={!data.sandboxUrl || copied}
                        className="flex-1 justify-start text-start font-normal"
                    >
                        <span className="truncate">
                            {data.sandboxUrl}
                        </span>
                    </Button>
                </Hint>
                <Hint text="Open in a new tab" side="bottom" align="start">
                    <Button
                        size="sm"
                        variant="outline"
                        disabled={!data.sandboxUrl}
                        onClick={() => {
                            if (!data.sandboxUrl) return;
                            window.open(data.sandboxUrl, "_blank");
                        }}
                    >
                        <ExternalLinkIcon />
                    </Button>
                </Hint>
            </div>
            {canEmbed ? (
                <iframe
                    key={fragmentKey}
                    className="h-full w-full"
                    sandbox="allow-forms allow-scripts allow-same-origin"
                    loading="lazy"
                    src={data.sandboxUrl}
                />
            ) : (
                <div className="h-full w-full flex items-center justify-center text-sm text-muted-foreground border rounded-md">
                    <div className="text-center space-y-2">
                        <p>Inline preview is blocked by this site.</p>
                        <p>Use the Open button to view in a new tab.</p>
                        {isLoading && (
                            <p className="text-xs text-blue-600">🔄 Setting up sandbox...</p>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};