
import { useRef, useState } from "react";

interface PickRow {
    "Source No."?: string;
    "Item No."?: string;
    Description?: string;
    Quantity?: number;
    "Registering Date"?: string;
    "Bin Code"?: string;
    "Zone Code"?: string;
    "User ID"?: string;
}

interface Order {
    orderNo: string;
    items: PickRow[];
}

export function OrderLayout() {
    const fileInputRef = useRef<HTMLInputElement>(null);

    const [orders, setOrders] = useState<Order[]>([]);
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState("");


    const handleFileUpload = async (
        event: React.ChangeEvent<HTMLInputElement>
    ) => {
        const files = event.target.files;

        if (!files || files.length === 0) return;

        setMessage("");
        setOrders([]);

        if (files.length !== 3) {
            setMessage("Please select all three Excel files.");
            event.target.value = "";
            return;
        }

        const invalidFile = Array.from(files).some(
            (file) => !file.name.toLowerCase().endsWith(".xlsx")
        );

        if (invalidFile) {
            setMessage("Only .xlsx files are accepted.");
            event.target.value = "";
            return;
        }

        const formData = new FormData();

        Array.from(files).forEach((file) => {
            formData.append("files", file);
        });

        setLoading(true);

        try {
            const response = await fetch("/api/import/upload", {
                method: "POST",
                body: formData,
            });

            const responseText = await response.text();

            if (!responseText) {
                throw new Error(
                    `Backend returned an empty response (HTTP ${response.status}).`
                );
            }

            let result;

            try {
                result = JSON.parse(responseText);
            } catch {
                throw new Error(
                    `Backend returned invalid JSON (HTTP ${response.status}). ` +
                    `Response: ${responseText.slice(0, 300)}`
                );
            }

            if (!response.ok) {
                throw new Error(
                    result.message ?? "Failed to upload Excel files."
                );
            }

            setMessage(
                `${result.message} Rows imported: ${result.rowsImported ?? 0}`
            );

        } catch (error) {
            console.error("Excel upload error:", error);

            setMessage(
                error instanceof Error
                    ? error.message
                    : "Failed to upload Excel files."
            );
        } finally {
            setLoading(false);
            event.target.value = "";
        }
    };

    return (
        <div className="flex flex-col gap-4 p-4">
            <div>
                <input
                    ref={fileInputRef}
                    type="file"
                    accept=".xlsx"
                    multiple
                    hidden
                    onChange={handleFileUpload}
                />

                <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={loading}
                    className="rounded-lg bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    {loading ? "Importing orders..." : "Import orders"}
                </button>
            </div>

            {message && (
                <p className="text-sm text-red-500">{message}</p>
            )}

            {orders.map((order) => (
                <div
                    key={order.orderNo}
                    className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm"
                >
                    <h2 className="text-lg font-semibold text-slate-800">
                        {order.orderNo}
                    </h2>

                    <div className="mt-3 border-t border-slate-200 pt-3">
                        <h3 className="mb-2 text-sm font-medium">
                            Warehouse movements
                        </h3>

                        <ul className="flex flex-col gap-2">
                            {order.items.map((item, index) => (
                                <li
                                    key={`${item["Item No."]}-${index}`}
                                    className="rounded-md bg-slate-50 p-2 text-sm text-slate-600"
                                >
                                    <p>
                                        <span className="font-medium">
                                            {item["Item No."]}
                                        </span>
                                        {" - "}
                                        {item.Description ?? "No description"}
                                    </p>

                                    <p>
                                        Quantity: {item.Quantity ?? 0}
                                    </p>

                                    <p>
                                        Bin: {item["Bin Code"] ?? "-"}
                                        {" | "}
                                        Zone: {item["Zone Code"] ?? "-"}
                                    </p>

                                    <p>
                                        Date: {item["Registering Date"] ?? "-"}
                                        {" | "}
                                        User: {item["User ID"] ?? "-"}
                                    </p>
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>
            ))}
        </div>
    );
}
