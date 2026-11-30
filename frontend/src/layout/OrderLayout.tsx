
import { useEffect, useState } from "react";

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
    const [orders, setOrders] = useState<Order[]>([]);
    const [loading, setLoading] = useState(true);
    const [message, setMessage] = useState("");

    useEffect(() => {
        const loadOrders = async () => {
            try {
                const response = await fetch("/api/import");
                const result = await response.json();


                if (!response.ok) {
                    throw new Error(
                        result.message ?? "Failed to retrieve orders"
                    );
                }

                const picks: PickRow[] = result.data.picks.data;

                const groupedOrders = new Map<string, PickRow[]>();

                for (const pick of picks) {
                    const orderNo = pick["Source No."];

                    if (!orderNo || !orderNo.startsWith("SO")) {
                        continue;
                    }

                    if (!groupedOrders.has(orderNo)) {
                        groupedOrders.set(orderNo, []);
                    }

                    groupedOrders.get(orderNo)!.push(pick);
                }

                const mappedOrders: Order[] = Array.from(
                    groupedOrders.entries()
                ).map(([orderNo, items]) => ({
                    orderNo,
                    items
                }));

                setOrders(mappedOrders);
            } catch (error) {
                console.error("Order loading error:", error);

                setMessage(
                    error instanceof Error
                        ? error.message
                        : "Failed to retrieve orders."
                );
            } finally {
                setLoading(false);
            }
        };

        loadOrders();
    }, []);

    if (loading) {
        return <p className="p-4 text-slate-500">Loading orders...</p>;
    }

    if (message) {
        return <p className="p-4 text-red-500">{message}</p>;
    }

    if (orders.length === 0) {
        return <p className="p-4 text-slate-500">No orders found.</p>;
    }

    return (
        <div className="flex flex-col gap-3 p-4">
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
