import { NextResponse } from "next/server";
import { createDevqDeviceAuthorization } from "../../../../../lib/data/devq";

export async function POST() {
  try {
    return NextResponse.json(await createDevqDeviceAuthorization(), { status: 201 });
  } catch (error) {
    console.error("[devq] could not start device authorization", error);
    return NextResponse.json({ error: "Could not start DevQ sign-in." }, { status: 500 });
  }
}
