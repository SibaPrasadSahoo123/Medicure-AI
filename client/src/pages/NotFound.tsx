import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 text-center">
      <p className="text-6xl font-extrabold text-primary/30">404</p>
      <h1 className="text-2xl font-bold">Page not found</h1>
      <p className="max-w-sm text-sm text-muted-foreground">
        The page you're looking for doesn't exist or you don't have permission to view it.
      </p>
      <Button asChild variant="outline">
        <Link to="/"><ArrowLeft className="h-4 w-4" /> Go home</Link>
      </Button>
    </div>
  );
}
