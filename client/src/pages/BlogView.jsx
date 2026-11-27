import React, { useState, useEffect } from "react";
import axios from "../api/axios";
import { useParams, useNavigate } from "react-router-dom";
import { sanitizeRichHtml } from "../utils/sanitizeHtml";
import { resolveImageUrl } from "../utils/imageUrl";
import SEO from "../components/common/SEO";

const backendUrl = import.meta.env.VITE_BACKEND_URL || "";

const BlogView = () => {
  const { id } = useParams();
  const [blog, setBlog] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchBlog = async () => {
      try {
        const response = await axios.get(`/blogs/${id}`);
        setBlog(response.data);
        setLoading(false);
      } catch (err) {
        setError("Failed to fetch the blog.");
        setLoading(false);
      }
    };

    fetchBlog();
  }, [id]);

  if (loading) {
    return <div>Loading...</div>;
  }

  if (error || !blog) {
    return (
      <div className="min-h-screen bg-gray-100 flex flex-col justify-center items-center p-6 text-center">
        <SEO
          title="Blog Not Found"
          description="The requested community blog could not be found."
          noindex={true}
          robots="noindex, nofollow"
        />
        <h1 className="text-2xl font-bold text-gray-800 mb-2">Blog Not Found</h1>
        <p className="text-sm text-gray-500 mb-4">{error || "This blog does not exist or may have been removed."}</p>
        <button
          onClick={() => navigate("/blogs")}
          className="text-blue-600 hover:underline text-sm font-medium"
        >
          &larr; Return to Community Blogs
        </button>
      </div>
    );
  }

  const canonicalUrl = `https://www.8bloggen.com/blogs/${id}`;
  const imageUrl = blog.image
    ? resolveImageUrl(blog.image)
    : undefined;

  const blogJsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "headline": blog.title,
    "mainEntityOfPage": {
      "@type": "WebPage",
      "@id": canonicalUrl
    },
    ...(imageUrl ? { "image": imageUrl } : {}),
    "publisher": {
      "@type": "Organization",
      "name": "8bloggen",
      "url": "https://www.8bloggen.com"
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 flex justify-center py-6 sm:py-10 px-2 sm:px-4">
      <SEO
        title={blog.title}
        description={blog.content?.slice(0, 200)?.replace(/<[^>]+>/g, " ")}
        canonicalUrl={canonicalUrl}
        ogType="article"
        image={imageUrl}
        jsonLd={blogJsonLd}
      />
      <div className="w-full max-w-4xl p-4 sm:p-8 bg-white rounded-lg shadow-lg">
        {/* Back to Blogs Button */}
        <button
          onClick={() => navigate("/blogs")} // Navigate back to blogs list
          className="mb-4 text-blue-500 hover:underline cursor-pointer"
        >
          &larr; Back to Blogs
        </button>

        {/* Display image if it exists */}
        {blog.image && (
          <img
            src={resolveImageUrl(blog.image)}
            alt={blog.title}
            className="w-full h-48 sm:h-72 object-cover rounded-t-lg"
          />
        )}

        {/* Blog Title */}
        <h1 className="text-2xl sm:text-3xl font-bold mt-6 break-words">{blog.title}</h1>

        {/* Blog Content with Tailwind Typography */}
        <div
          className="mt-4 prose max-w-none break-anywhere"
          dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(blog.content) }}
        />

        {/* Blog Tags */}
        {blog.tags && blog.tags.length > 0 && (
          <div className="mt-4 text-sm text-gray-500">
            <span className="font-semibold">Tags:</span> {blog.tags.join(", ")}
          </div>
        )}
      </div>
    </div>
  );
};

export default BlogView;
