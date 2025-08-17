import React, { useEffect, useState } from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";

function App() {
  const [activeTab, setActiveTab] = useState("raw");
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [page, setPage] = useState(1);
  const perPage = 25;
  const [total, setTotal] = useState(0);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const tab = activeTab === "raw" ? "raw-sales" : "clean-sales";
        const url = new URL(`http://localhost:4000/api/${tab}`);
        url.searchParams.append("page", page);
        url.searchParams.append("perPage", perPage);
        if (searchTerm) url.searchParams.append("search", searchTerm);

        const res = await fetch(url.toString());
        const json = await res.json();
        setData(json.data || []);
        setTotal(json.total || 0);
        setLoading(false);
      } catch (err) {
        console.error(err);
        setLoading(false);
      }
    };
    fetchData();
  }, [activeTab, page, searchTerm]);

  const totalPages = Math.ceil(total / perPage);

  const getCategoryData = () => {
    const categoryMap = {};
    data.forEach(item => {
      const category = item.category || "Unknown";
      categoryMap[category] = (categoryMap[category] || 0) + 1;
    });
    return Object.entries(categoryMap).map(([name, count]) => ({ name, count }));
  };

  const renderTable = (rows) => (
    <div style={styles.tableContainer}>
      <table style={styles.table}>
        <thead>
          <tr>
            {[
              "Product ID","Product Name","Category","Discounted Price","Actual Price",
              "Discount %","Rating","Rating Count",
              ...(activeTab === "raw" ? ["Image"] : []),
              "Product Link"
            ].map((header, idx) => (
              <th key={idx} style={styles.th}>{header}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((item, idx) => (
            <tr key={idx} style={idx % 2 === 0 ? styles.rowEven : styles.rowOdd} className="tableRow">
              <td style={styles.td}>{item.product_id}</td>
              <td style={styles.td}>{item.product_name}</td>
              <td style={styles.td}>{item.category}</td>
              <td style={styles.td}>{item.discounted_price}</td>
              <td style={styles.td}>{item.actual_price}</td>
              <td style={styles.td}>{item.discount_percentage}</td>
              <td style={styles.td}>{item.rating}</td>
              <td style={styles.td}>{item.rating_count}</td>
              {activeTab === "raw" && (
                <td style={styles.td}>
                  {item.img_link ? <img src={item.img_link} alt="" style={styles.image} /> : null}
                </td>
              )}
              <td style={styles.td}>
                {item.product_link ? <a href={item.product_link} target="_blank" rel="noopener noreferrer" style={styles.link}>View</a> : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <div style={styles.container}>
      <h1 style={styles.heading}>📦 Amazon Sales Dashboard</h1>

      <div style={styles.tabContainer}>
        {["raw","clean"].map(tab => (
          <button
            key={tab}
            onClick={() => { setActiveTab(tab); setPage(1); setSearchTerm(""); }}
            style={{
              ...styles.tabButton,
              background: activeTab===tab ? (tab==="raw"?"linear-gradient(135deg,#ff7043,#ff8a65)":"linear-gradient(135deg,#5c6bc0,#7986cb)"):"#eceff1",
              color: activeTab===tab ? "#fff":"#37474f",
              boxShadow: activeTab===tab ? "0 6px 20px rgba(0,0,0,0.25)" : "none",
            }}
          >
            {tab==="raw" ? "Raw Data":"Cleaned Data"}
          </button>
        ))}
      </div>

      <div style={styles.searchContainer}>
        <input
          type="text"
          placeholder="🔍 Search products..."
          value={searchTerm}
          onChange={e => setSearchTerm(e.target.value)}
          style={styles.searchBox}
        />
      </div>

      {loading ? <p style={styles.loadingText}>Loading data...</p> : renderTable(data)}

      {/* Chart */}
      {data.length > 0 && (
        <div style={styles.chartContainer}>
          <h2 style={styles.chartHeading}>📊 Products by Category</h2>
          <ResponsiveContainer width="100%" height={400}>
            <BarChart data={getCategoryData()} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Legend />
              <Bar dataKey="count" fill="#5c6bc0" radius={[5,5,0,0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      <div style={styles.pagination}>
        <button onClick={()=>setPage(p=>Math.max(1,p-1))} disabled={page===1} style={styles.pageButton}>◀ Previous</button>
        <span style={styles.pageInfo}>Page {page} of {totalPages}</span>
        <button onClick={()=>setPage(p=>Math.min(totalPages,p+1))} disabled={page===totalPages} style={styles.pageButton}>Next ▶</button>
      </div>

      {/* Extra CSS for hover effect */}
      <style>{`
        .tableRow:hover {
          background: linear-gradient(90deg, #e0f7fa, #b2ebf2);
          transition: 0.3s;
        }
      `}</style>
    </div>
  );
}

const styles = {
  container: { padding: 30, fontFamily: "'Poppins', sans-serif", backgroundColor: "#f0f2f5", minHeight: "100vh" },
  heading: { textAlign: "center", marginBottom: 30, color: "#37474f", fontSize: "2.5rem", fontWeight: 600 },
  tabContainer: { textAlign: "center", marginBottom: 20 },
  tabButton: { padding:"12px 28px", margin:"0 8px", border:"none", borderRadius:30, cursor:"pointer", fontWeight:500, fontSize:16, transition:"0.3s" },
  searchContainer: { textAlign: "center", marginBottom: 30 },
  searchBox: { padding: 14, width: 320, borderRadius: 30, border: "1px solid #b0bec5", outline: "none", boxShadow:"0 4px 10px rgba(0,0,0,0.1)", fontSize:16 },
  tableContainer: { overflowX: "auto", maxHeight: "550px", backgroundColor:"#ffffff", borderRadius: 15, padding:15, boxShadow:"0 8px 20px rgba(0,0,0,0.1)", marginBottom:40 },
  table: { 
    borderCollapse:"collapse", 
    width:"100%", 
    minWidth: "900px", 
    border: "2px solid black", // BLACK BORDER
    borderRadius: "10px", 
    overflow:"hidden" 
  },
  th: { 
    padding:14, 
    borderBottom:"2px solid black", // BLACK BORDER
    backgroundColor:"#607d8b", 
    color:"#fff", 
    textAlign:"center", 
    fontWeight:600, 
    position:"sticky", 
    top:0, 
    zIndex:2,
    border: "1px solid black" // BLACK BORDER
  },
  td: { 
    padding:12, 
    borderBottom:"1px solid black", // BLACK BORDER
    textAlign:"center", 
    transition:"background 0.3s",
    border: "1px solid black" // BLACK BORDER
  },
  rowEven: { backgroundColor:"#fdfdfd", cursor:"pointer" },
  rowOdd: { backgroundColor:"#f7f9fb", cursor:"pointer" },
  image: { width:50, borderRadius:8, boxShadow: "0 2px 5px rgba(0,0,0,0.2)" },
  link: { color:"#039be5", textDecoration:"none", fontWeight:500 },
  loadingText: { textAlign:"center", color:"#607d8b", fontSize:18 },
  pagination: { marginTop:30, textAlign:"center" },
  pageButton: { padding:"10px 18px", margin:"0 6px", borderRadius:25, border:"none", backgroundColor:"#5c6bc0", color:"#fff", cursor:"pointer", fontWeight:500, transition:"0.3s" },
  pageInfo: { margin:"0 12px", fontWeight:500, fontSize:16 },
  chartContainer: { marginTop:50, backgroundColor:"#fff", padding:25, borderRadius:15, boxShadow:"0 8px 20px rgba(0,0,0,0.1)" },
  chartHeading: { textAlign:"center", marginBottom:25, color:"#37474f", fontSize:"1.8rem", fontWeight:600 }
};

export default App;
