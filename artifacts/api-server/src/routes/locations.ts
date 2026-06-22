import { Router } from "express";

const router = Router();

interface Coordinate {
  id: string;
  latitude: number;
  longitude: number;
  accuracy: number | null;
  timestamp: number;
  sessionId: string;
  synced: boolean;
}

interface LocationBatch {
  coordinates: Coordinate[];
}

router.post("/", (req, res) => {
  const body = req.body as LocationBatch;
  if (!body?.coordinates || !Array.isArray(body.coordinates)) {
    res.status(400).json({ error: "coordinates array required" });
    return;
  }
  const count = body.coordinates.length;
  req.log.info({ count }, "Received location batch");
  res.json({ received: count, status: "ok" });
});

export default router;
