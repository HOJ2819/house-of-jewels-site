House of Jewels
===============

A static jewellery showcase for GitHub Pages. Purchases take place on Amazon India.
Serve the repository with any static web server. There is no build step.
When publishing with GitHub Pages, serve the repository root and keep paths relative.

Pages
-----
index.html            Home
products.html         Collections, filtering and price sorting
product-detail.html   Product page selected by ?id=PRODUCT_ID
about.html            Brand story
care.html             Jewellery care and styling
contact.html          Email draft form, WhatsApp and Amazon order support
faq.html              Frequently asked questions
policies.html         Privacy policy and terms
privacy.html          Entry point for links to the previous privacy page

Catalogue
---------
Edit js/products.js to add a piece or change a price. Keep each id unique and
stable because it is used in product detail links. Provide a name, category,
finish, full description, details, image paths with alt text and the matching
Amazon India product URL. Add optional collection tags under edits. Enter
sellingPrice and mrp as INR numbers. Leave discountPercent as null to calculate
the rounded saving automatically. Unknown prices should be null.

Product photographs live in Images/. The hero is an illustrative campaign image.
The contact form opens an email draft in the visitor's email app.
